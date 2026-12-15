const { combineRgb } = require('@companion-module/base')

//define colors GLOABALLY
const WHITE = combineRgb(255, 255, 255)
const BLACK = combineRgb(0, 0, 0)
const GREEN = combineRgb(0, 153, 0)
const ORANGE = combineRgb(204, 102, 0)
const RED = combineRgb(204, 0, 0)

const statusFeedback = (flag, bgcolor) => ({
	feedbackId: 'ups_status',
	options: { flag },
	style: { bgcolor, color: WHITE },
})

const display = (name, text, feedbacks = []) => ({
	type: 'button',
	category: 'Status',
	name,
	style: { text, size: '14', color: WHITE, bgcolor: BLACK },
	steps: [{ down: [{ actionId: 'refresh', options: {} }], up: [] }],
	feedbacks,
})

module.exports.getPresets = (self) => {
	const v = (id) => `$(${self.label}:${id})`

	const presets = {
		status: display('Status', v('status_text'), [
			statusFeedback('OL', GREEN),
			statusFeedback('OB', ORANGE),
			statusFeedback('LB', RED),
		]),
		battery: display('Battery charge', `BATT\n${v('battery_charge')}%`, [
			{
				feedbackId: 'battery_charge',
				options: { op: 'below', value: 20 },
				style: { bgcolor: RED, color: WHITE },
			},
		]),
		runtime: display('Runtime', `RUNTIME\n${v('runtime_formatted')}`, [statusFeedback('OB', ORANGE)]),
		load: display('Load', `LOAD\n${v('ups_load')}%\n${v('load_watts')}W`, [
			{
				feedbackId: 'load',
				options: { op: 'above', value: 80 },
				style: { bgcolor: RED, color: WHITE },
			},
		]),
		input: display('Input voltage', `IN\n${v('input_voltage')}V`, [statusFeedback('OB', ORANGE)]),
		output: display('Output voltage', `OUT\n${v('output_voltage')}V`),
	}

	// dont make these a preset for safety reasons ig
	const safe = self.commands.filter((c) => !/^(load\.|shutdown\.|outlet\..*\.(off|cycle|shutdown))/.test(c))

	for (const cmd of safe) {
		presets[`cmd_${cmd}`] = {
			type: 'button',
			category: 'Commands',
			name: cmd,
			style: { text: cmd.replace(/\./g, '\n'), size: '7', color: WHITE, bgcolor: combineRgb(51, 51, 51) },
			steps: [{ down: [{ actionId: 'instant_command', options: { command: cmd } }], up: [] }],
			feedbacks: [],
		}
	}

	return presets
}
