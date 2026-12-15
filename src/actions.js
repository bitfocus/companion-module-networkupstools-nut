module.exports.getActions = (self) => {
	const choices = self.commands.map((c) => ({ id: c, label: c }))

	return {
		instant_command: {
			name: 'Run UPS command',
			description:
				'Requires a NUT user with instcmds permission.',
			options: [
				{
					type: 'dropdown',
					id: 'command',
					label: 'Command',
					choices,
					default: choices[0]?.id ?? 'beeper.mute',
					allowCustom: true,
				},
			],
			callback: async (action) => {
				await self.runCommand(String(action.options.command).trim())
			},
		},
		refresh: {
			name: 'Refresh',
			options: [],
			callback: async () => {
				await self.poll()
			},
		},
	}
}
