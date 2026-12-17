const { Regex } = require('@companion-module/base')


module.exports.getConfigFields = () => [
	{
		type: 'static-text',
		id: 'info',
		label: 'Information',
		width: 12,
		value:
			'Connects to a NUT server and polls UPS Status.',
	},
	{
		type: 'textinput',
		id: 'host',
		label: 'NUT server IP or hostname',
		width: 8,
		default: '',
		regex: Regex.HOSTNAME,
	},
	{
		type: 'number',
		id: 'port',
		label: 'Port',
		width: 4,
		default: 3493,
		min: 1,
		max: 65535,
	},
	{
		type: 'textinput',
		id: 'ups',
		label: 'UPS name as configured in ups.conf',
		width: 12,
		default: '',
	},
	{
		type: 'number',
		id: 'pollInterval',
		label: 'Poll interval (ms)',
		width: 6,
		default: 2000,
		min: 500,
		max: 60000,
	},
	{
		type: 'static-text',
		id: 'spacer',
		label: '',
		width: 6,
		value: '',
	},
	{
		type: 'textinput',
		id: 'username',
		label: 'Username (optional)',
		width: 6,
		default: '',
	},
	{
		type: 'secret-text',
		id: 'password',
		label: 'Password (optional)',
		width: 6,
	},
]
