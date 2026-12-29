const net = require('net')
const { EventEmitter } = require('events')

const REQUEST_TIMEOUT = 5000

function unquote(s) {
	return s.replace(/\\(.)/g, '$1')
}

function quote(s) {
	return `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

// pray for my sanity

class NutClient extends EventEmitter {
	constructor(host, port) {
		super()
		this.host = host
		this.port = port
		this.socket = null
		this.buffer = ''
		this.queue = []
		this.timer = null
		this.destroyed = false
	}

	connect() {
		this.socket = net.createConnection({ host: this.host, port: this.port })
		this.socket.setEncoding('utf8')
		this.socket.setKeepAlive(true, 10000)

		this.socket.on('connect', () => this.emit('connect'))
		this.socket.on('data', (data) => this._onData(data))
		this.socket.on('error', (err) => this.emit('error', err))
		this.socket.on('close', () => {
			this._clearTimer()
			const pending = this.queue
			this.queue = []
			for (const req of pending) req.reject(new Error('Connection closed'))
			this.emit('close')
		})
	}

	destroy() {
		this.destroyed = true
		if (this.socket) {
			this.socket.removeAllListeners('data')
			this.socket.destroy()
		}
	}

	request(command, isList = false) {
		return new Promise((resolve, reject) => {
			if (!this.socket || this.socket.destroyed) {
				reject(new Error('Not connected'))
				return
			}
			this.queue.push({ command, isList, lines: [], resolve, reject })
			if (this.queue.length === 1) this._sendNext()
		})
	}

	async listUps() {
		const lines = await this.request('LIST UPS', true)
		return lines
			.map((l) => l.match(/^UPS (\S+) "(.*)"$/))
			.filter(Boolean)
			.map((m) => ({ name: m[1], description: unquote(m[2]) }))
	}

	async listVars(ups) {
		const lines = await this.request(`LIST VAR ${ups}`, true)
		const vars = {}
		for (const line of lines) {
			const m = line.match(/^VAR \S+ (\S+) "(.*)"$/)
			if (m) vars[m[1]] = unquote(m[2])
		}
		return vars
	}

	async listCommands(ups) {
		const lines = await this.request(`LIST CMD ${ups}`, true)
		return lines
			.map((l) => l.match(/^CMD \S+ (\S+)$/))
			.filter(Boolean)
			.map((m) => m[1])
	}

	async login(username, password) {
		await this.request(`USERNAME ${quote(username)}`)
		await this.request(`PASSWORD ${quote(password)}`)
	}

	instantCommand(ups, command) {
		return this.request(`INSTCMD ${ups} ${command}`)
	}

	_sendNext() {
		const req = this.queue[0]
		if (!req) return
		this._clearTimer()
		this.timer = setTimeout(() => {
			this.socket?.destroy(new Error(`No response to "${req.command.split(' ')[0]}"`))
		}, REQUEST_TIMEOUT)
		this.socket.write(req.command + '\n')
	}

	_onData(data) {
		this.buffer += data
		let index
		while ((index = this.buffer.indexOf('\n')) !== -1) {
			const line = this.buffer.slice(0, index).replace(/\r$/, '')
			this.buffer = this.buffer.slice(index + 1)
			this._onLine(line)
		}
	}

	_onLine(line) {
		const req = this.queue[0]
		if (!req) return

		if (line.startsWith('ERR ')) {
			this._finish().reject(new Error(line.slice(4)))
			return
		}

		if (req.isList) {
			if (line.startsWith('BEGIN LIST')) return
			if (line.startsWith('END LIST')) {
				this._finish().resolve(req.lines)
				return
			}
			req.lines.push(line)
			return
		}

		this._finish().resolve(line)
	}

	_finish() {
		this._clearTimer()
		const req = this.queue.shift()
		this._sendNext()
		return req
	}

	_clearTimer() {
		if (this.timer) {
			clearTimeout(this.timer)
			this.timer = null
		}
	}
}

module.exports = { NutClient }
