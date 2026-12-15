const { combineRgb } = require('@companion-module/base')
const { STATUS_FLAGS, statusFlags } = require('./status')

const WHITE = combineRgb(255, 255, 255)

module.exports.getFeedbacks = (self) => ({
	ups_status: {
		type: 'boolean',
		name: 'UPS status flag',
		description: 'True when the UPS reports the selected status',
		defaultStyle: { bgcolor: combineRgb(204, 102, 0), color: WHITE },
		options: [
			{
				type: 'dropdown',
				id: 'flag',
				label: 'Status',
				default: 'OB',
				choices: Object.entries(STATUS_FLAGS).map(([id, label]) => ({ id, label: `${label} (${id})` })),
			},
		],
		callback: (fb) => statusFlags(self.vars['ups.status']).includes(fb.options.flag),
	},
	battery_charge: {
		type: 'boolean',
		name: 'Battery charge',
		defaultStyle: { bgcolor: combineRgb(204, 0, 0), color: WHITE },
		options: [
			{
				type: 'dropdown',
				id: 'op',
				label: 'Condition',
				default: 'below',
				choices: [
					{ id: 'below', label: 'Below' },
					{ id: 'above', label: 'Above' },
				],
			},
			{ type: 'number', id: 'value', label: 'Percent', default: 20, min: 0, max: 100 },
		],
		callback: (fb) => compare(self.vars['battery.charge'], fb.options.op, fb.options.value),
	},
	load: {
		type: 'boolean',
		name: 'UPS load',
		defaultStyle: { bgcolor: combineRgb(204, 0, 0), color: WHITE },
		options: [
			{
				type: 'dropdown',
				id: 'op',
				label: 'Condition',
				default: 'above',
				choices: [
					{ id: 'below', label: 'Below' },
					{ id: 'above', label: 'Above' },
				],
			},
			{ type: 'number', id: 'value', label: 'Percent', default: 80, min: 0, max: 200 },
		],
		callback: (fb) => compare(self.vars['ups.load'], fb.options.op, fb.options.value),
	},
})

function compare(raw, op, threshold) {
	const value = parseFloat(raw)
	if (!Number.isFinite(value)) return false
	return op === 'below' ? value < threshold : value > threshold
}
