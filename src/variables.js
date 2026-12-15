const { statusFlags, statusText, formatDuration } = require('./status')

const DERIVED = [
	{ variableId: 'ups_name', name: 'UPS name on the NUT' },
	{ variableId: 'status_text', name: 'Status' },
	{ variableId: 'on_battery', name: 'On battery (boolean)' },
	{ variableId: 'low_battery', name: 'Low battery (boolean)' },
	{ variableId: 'runtime_formatted', name: 'Battery runtime (h:mm:ss)' },
	{ variableId: 'load_watts', name: 'Estimated load in watts' },
]

const toId = (nutName) => nutName.replace(/[^a-zA-Z0-9_]/g, '_')

module.exports = {
	updateVariables: function () {
		const self = this
		const names = Object.keys(self.vars).sort()
		const signature = names.join(',')

		if (signature !== self.varSignature) {
			self.varSignature = signature
			self.setVariableDefinitions([
				...DERIVED,
				...names.map((n) => ({ variableId: toId(n), name: n })),
			])
		}

		const v = self.vars
		const flags = statusFlags(v['ups.status'])
		const load = parseFloat(v['ups.load'])
		const nominal = parseFloat(v['ups.realpower.nominal'])

		const values = {
			ups_name: self.upsName || '',
			status_text: statusText(v['ups.status']),
			on_battery: flags.includes('OB'),
			low_battery: flags.includes('LB'),
			runtime_formatted: formatDuration(v['battery.runtime']),
			load_watts:
				v['ups.realpower'] ??
				(Number.isFinite(load) && Number.isFinite(nominal) ? Math.round((load / 100) * nominal) : ''),
		}
		for (const n of names) values[toId(n)] = v[n]

		self.setVariableValues(values)
	},
}
