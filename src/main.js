const { InstanceBase, runEntrypoint, InstanceStatus } = require('@companion-module/base')
const { NutClient } = require('./nut')
const { getConfigFields } = require('./config')
const { getActions } = require('./actions')
const { getFeedbacks } = require('./feedbacks')
const { getPresets } = require('./presets')
const variables = require('./variables')
const UpgradeScripts = require('./upgrades')

const RECONNECT_DELAY = 5000
//default... not changable rn

class NutInstance extends InstanceBase {
	async init(config, _isFirstInit, secrets) {
		await this.configUpdated(config, secrets)
	}

	async configUpdated(config, secrets) {
		this.config = config
		this.secrets = secrets || {}
		this.teardown()

		this.vars = {}
		this.varSignature = null
		this.commands = []
		this.commandsLoaded = false
		this.commandsError = null
		this.pollError = null
		this.upsName = ''
		this.loggedIn = false

		this.updateDefinitions()
		this.updateVariables()

		if (!config.host) {
			this.updateStatus(InstanceStatus.BadConfig, 'NUT ip address is required')
			return
		}
		this.connect()
	}

	async destroy() {
		this.teardown()
	}

	getConfigFields() {
		return getConfigFields()
	}

	updateDefinitions() {
		this.setActionDefinitions(getActions(this))
		this.setFeedbackDefinitions(getFeedbacks(this))
		this.setPresetDefinitions(getPresets(this))
	}

	connect() {
		this.updateStatus(InstanceStatus.Connecting)

		const client = new NutClient(this.config.host, Number(this.config.port) || 3493)
		this.client = client

		client.on('connect', () => this.onConnected(client))
		client.on('error', (err) => {
			this.log('debug', `NUT connection error: ${err.message}`)
			this.updateStatus(InstanceStatus.ConnectionFailure, err.message)
		})
		client.on('close', () => {
			if (this.client !== client) return
			this.stopPolling()
			this.vars = {} //clear vars so we dont hold crusty data
			this.updateVariables()
			this.checkFeedbacks()
			this.setVariableValues({ status_text: 'Disconnected' })
			this.client = null
			this.reconnectTimer = setTimeout(() => this.connect(), RECONNECT_DELAY)
		})

		client.connect()
	}

	async onConnected(client) {
		try {
			const ups = (this.config.ups || '').trim()
			if (ups) {
				this.upsName = ups
			} else {
				const list = await client.listUps()
				if (list.length === 0) throw new Error('No UPS found on the NUT')
				this.upsName = list[0].name
			}

			const username = (this.config.username || '').trim()
			const password = this.secrets.password || ''
			if (username && password) {
				try {
					await client.login(username, password)
					this.loggedIn = true
				} catch (err) {
					this.log('warn', `NUT login failed (${err.message})`)
				}
			}

			// the first successful poll also loads the command list
			this.commandsLoaded = false
			await this.poll()
			if (this.client !== client) return
			this.startPolling()
		} catch (err) {
			if (client.destroyed) return // closed by teardown(), the status is no longer ours to set
			const unknown = err.message === 'UNKNOWN-UPS'
			this.updateStatus(
				unknown ? InstanceStatus.BadConfig : InstanceStatus.ConnectionFailure,
				unknown ? `UPS "${this.upsName}" not found` : err.message,
			)
			client.destroy()
		}
	}

	async poll() {
		const client = this.client
		if (!client || !this.upsName || this.polling) return
		this.polling = true
		try {
			const vars = await client.listVars(this.upsName)
			if (this.client !== client) return
			this.vars = vars
			this.pollError = null
			this.updateVariables()
			this.checkFeedbacks()
			this.updateStatus(InstanceStatus.Ok)

			if (!this.commandsLoaded) await this.loadCommands(client)
		} catch (err) {
			if (this.client !== client) return
			if (err.message === 'UNKNOWN-UPS') {
				this.updateStatus(InstanceStatus.BadConfig, `UPS "${this.upsName}" not found`)
			} else if (err.message === 'DATA-STALE' || err.message === 'DRIVER-NOT-CONNECTED') {
				this.updateStatus(InstanceStatus.UnknownWarning, `NUT driver: ${err.message}`)
			} else {
				// only log a change, this can repeat on every poll
				if (this.pollError !== err.message) this.log('warn', `Poll failed: ${err.message}`)
				this.pollError = err.message
				this.updateStatus(InstanceStatus.UnknownWarning, `Could not read UPS data: ${err.message}`)
			}
		} finally {
			this.polling = false
		}
	}

	// Retried by every successful poll until it works, as the UPS driver may not be ready when we connect
	async loadCommands(client) {
		try {
			const commands = await client.listCommands(this.upsName)
			if (this.client !== client) return
			this.commands = commands
			this.commandsLoaded = true
			this.commandsError = null
			this.updateDefinitions()
		} catch (err) {
			if (this.client !== client) return
			if (this.commandsError !== err.message) this.log('warn', `Could not load the UPS commands: ${err.message}`)
			this.commandsError = err.message
		}
	}

	async runCommand(command) {
		if (!command) return
		const client = this.client
		if (!client) {
			this.log('warn', `no ups connection - cannot run ${command}`)
			return
		}
		if (!this.loggedIn) {
			this.log('warn', `Please set a NUT username and password to run ${command}`)
			return
		}
		try {
			await client.instantCommand(this.upsName, command)
			this.log('info', `Ran UPS command ${command}`)
			if (this.client !== client) return
			clearTimeout(this.refreshTimer)
			this.refreshTimer = setTimeout(() => this.poll(), 500)
		} catch (err) {
			this.log('error', `UPS command ${command} failed: ${err.message}`)
		}
	}

	startPolling() {
		this.stopPolling()
		const ms = Math.max(500, Number(this.config.pollInterval) || 2000)
		this.pollTimer = setInterval(() => this.poll(), ms)
	}

	stopPolling() {
		if (this.pollTimer) {
			clearInterval(this.pollTimer)
			this.pollTimer = null
		}
	}

	teardown() {
		this.stopPolling()
		clearTimeout(this.refreshTimer)
		this.refreshTimer = null
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer)
			this.reconnectTimer = null
		}
		if (this.client) {
			const client = this.client
			this.client = null
			client.destroy()
		}
	}
}

Object.assign(NutInstance.prototype, variables)

runEntrypoint(NutInstance, UpgradeScripts)
