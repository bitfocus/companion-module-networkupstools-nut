//define status shorthands
//should be gloabl as of 12/11 on nut docs
const STATUS_FLAGS = {
	OL: 'Online',
	OB: 'On Battery',
	LB: 'Low Battery',
	HB: 'High Battery',
	RB: 'Replace Battery',
	CHRG: 'Charging',
	DISCHRG: 'Discharging',
	BYPASS: 'Bypass',
	CAL: 'Calibrating',
	OFF: 'Offline',
	OVER: 'Overloaded',
	TRIM: 'Trimming Voltage',
	BOOST: 'Boosting Voltage',
	FSD: 'Forced Shutdown',
	ALARM: 'Alarm',
	TEST: 'Testing',
}

function statusFlags(status) {
	return String(status || '')
		.split(/\s+/)
		.filter(Boolean)
}

function statusText(status) {
	return statusFlags(status)
		.map((f) => STATUS_FLAGS[f] || f)
		.join(', ')
}

function formatDuration(seconds) {
	const s = parseInt(seconds)
	if (!Number.isFinite(s) || s < 0) return ''
	const h = Math.floor(s / 3600)
	const m = Math.floor((s % 3600) / 60)
	const sec = String(s % 60).padStart(2, '0')
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

module.exports = { STATUS_FLAGS, statusFlags, statusText, formatDuration }
