## Network UPS Tools (NUT)

Monitor any UPS using [Network UPS Tools](https://networkupstools.org/) by connecting to a Network UPS Tools TCP Server.

You need to setup a working NUT config first. Test that `upsc <upsname>@<host>` gives an output (with things like battery percentage) and it will work.

### Configuration

- **NUT server IP address**: Use `localhost` if it's running locally on your device with Companion.
- **Port**: defaults to _**3493**_ unless you changed it in upsd.conf.
- **UPS name**: the section name from ups.conf Leave it blank if you plan to use the first ups on that section. To monitor several UPSes (same section or different), add the module multiple times.
- **Poll interval**: how often we will ping the UPS.
- **Username / Password**: only needed if you plan to run commands.

### Variables

Run `upsc <upsname>@<host>` to see which variables your UPS sends and what to expect the ouput to look like.

This module also provides some basic variables for any UPS:

| Variable            | Description                                   |
| ------------------- | --------------------------------------------- |
| `status_text`       | ex. "Online, Charging", or "Disconnected"     |
| `on_battery`        | Self explanatory                              |
| `low_battery`       | Self explanatory                              |
| `runtime_formatted` | Battery estimated runtime formated as h:mm:ss |
| `load_watts`        | If reported... otherwise it is estimated      |
| `ups_name`          | Name of the UPS being monitored               |

### Actions

- **Run UPS command**: runs a command.
- **Refresh now**: polls the ups.

### Feedbacks

- **UPS status flag**: Online, On Battery, Low Battery, Replace Battery, etc
- **Battery charge** above or below a certain percentage
- **UPS load** above or below a certain percentage
