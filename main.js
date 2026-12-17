const { InstanceBase, runEntrypoint, InstanceStatus } = require('@companion-module/base')
const { NutClient } = require('./src/nut')
const { getConfigFields } = require('./src/config')
const { getActions } = require('./src/actions')
const { getFeedbacks } = require('./src/feedbacks')
const { getPresets } = require('./src/presets')
const variables = require('./src/variables')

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
			if (this.config.ups) {
				this.upsName = this.config.ups.trim()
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

			this.commands = await client.listCommands(this.upsName).catch(() => [])
			this.updateDefinitions()

			await this.poll()
			this.startPolling()
		} catch (err) {
			const unknown = err.message === 'UNKNOWN-UPS'
			this.updateStatus(
				unknown ? InstanceStatus.BadConfig : InstanceStatus.ConnectionFailure,
				unknown ? `UPS "${this.upsName}" not found` : err.message,
			)
			client.destroy()
		}
	}

	async poll() {
		if (!this.client || this.polling) return
		this.polling = true
		try {
			this.vars = await this.client.listVars(this.upsName)
			this.updateVariables()
			this.checkFeedbacks()
			this.updateStatus(InstanceStatus.Ok)
		} catch (err) {
			if (err.message === 'UNKNOWN-UPS') {
				this.updateStatus(InstanceStatus.BadConfig, `UPS "${this.upsName}" not found`)
			} else if (err.message === 'DATA-STALE' || err.message === 'DRIVER-NOT-CONNECTED') {
				this.updateStatus(InstanceStatus.UnknownWarning, `NUT driver: ${err.message}`)
			} else {
				this.log('debug', `Poll failed: ${err.message}`)
			}
		} finally {
			this.polling = false
		}
	}

	async runCommand(command) {
		if (!command) return
		if (!this.client) {
			this.log('warn', `no ups connection - cannot run ${command}`)
			return
		}
		if (!this.loggedIn) {
			this.log('warn', `Please set a NUT username and password to run ${command}`)
			return
		}
		try {
			await this.client.instantCommand(this.upsName, command)
			this.log('info', `Ran UPS command ${command}`)
			setTimeout(() => this.poll(), 500)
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

runEntrypoint(NutInstance, [])
