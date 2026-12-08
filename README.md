# Radiator Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5?logo=homeassistantcommunitystore&logoColor=white)](https://hacs.xyz/docs/faq/custom_repositories/) [![Validate](https://github.com/spikey1965/ha-radiator-card/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/spikey1965/ha-radiator-card/actions/workflows/validate.yml) [![Release](https://img.shields.io/github/v/release/spikey1965/ha-radiator-card)](https://github.com/spikey1965/ha-radiator-card/releases/latest) [![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/bobgreggr)

A Home Assistant dashboard card for smart radiator valves: a dial for every room, a **Today** clock that shows when each radiator heated, a timer for every room, **Boost**, **Away**, and **Turn down while a window is open**. It works with any valve that shows up as a `climate.` entity, such as Zigbee2MQTT, ZHA, Tado or Netatmo.

📖 [Step-by-step guide and live demo](https://mymediabuild.uk/home-assistant-radiator-card/) · ☕ [Buy me a coffee](https://buymeacoffee.com/bobgreggr)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=spikey1965&repository=ha-radiator-card&category=plugin)

![Radiator Card: six radiator dials with their modes, Boost and sensor chips, and the Today clock underneath](images/desk.png)

## What it does

- **A dial for every room**: the room temperature, the setting, + and − buttons, and Heat / Auto / Off. A flame shows which radiators are heating right now.
- **Sensor chips** for humidity, battery, child lock (tap to lock or unlock) and an open window. The editor finds them on the valve's device for you.
- **Today** clock: a 24-hour clock with one ring per radiator. Solid orange is when it really heated (from Home Assistant's history), faded is when the timer wants it warm.
- **A timer for every room**: Morning, Midday and Evening, every day or weekdays + weekends, with a Warm and a Set-back temperature. Copy one room's times to the rest with one press.
- **Boost** any room for 30 minutes, 1 hour or 2 hours, after which it goes back by itself.
- **Away**: pick when you'll be back and everything drops to frost protection until then.
- **Turn down while a window is open**: after a minute the radiator drops to frost protection, and goes back when the window shuts.
- An **All off** button in the header and a different colour per radiator. The card follows your Home Assistant theme, light or dark.
- It works on phones, tablets and wall panels.

The timer, Boost, Away and the window turn-down are saved into Home Assistant (a Schedule helper per radiator and one automation), so they keep running with no screen open and survive restarts.

<p align="center"><img src="images/schedule.png" alt="The Schedule pop-up: room chips, Morning, Midday and Evening times, Warm and Set-back" width="420"> &nbsp; <img src="images/phone.png" alt="The card on a phone" width="260"></p>

![The Today clock: one ring per radiator, with when it heated and when the timer wants it warm](images/today.png)

## What you need

- A recent Home Assistant (tested on 2026.11).
- Radiator valves that show up as `climate.` entities.
- An **admin** login to set up the timer, Boost and Away (they save a Schedule helper and an automation, which only admins can do). Everyone else can still use the dials.

## Install

### With HACS

1. Press the **Open in HACS** button above (or in HACS: ⋮ → **Custom repositories**, add `https://github.com/spikey1965/ha-radiator-card` as type **Dashboard**).
2. Download **Radiator Card**, then refresh the browser.

### By hand

1. Download `radiator-card.js` from the [latest release](https://github.com/spikey1965/ha-radiator-card/releases/latest) and copy it into your `config/www/` folder (restart Home Assistant once if you just made that folder).
2. **Settings → Dashboards → ⋮ → Resources → Add resource**: `/local/radiator-card.js?v=1.0.0`, type **JavaScript module**. Change the `?v=` number when you update.

## Add it to a dashboard

Edit a dashboard, press **Add card** and search for **Radiator Card**. Press **Add all my radiators**: it adds every valve and finds each one's humidity, battery, child lock and window sensors. Rename rooms or change sensors under **More**.

In YAML, this is all it needs:

```yaml
type: custom:mmb-radiator-card
title: Heating
radiators:
  - entity: climate.living_room_radiator
  - entity: climate.kitchen_radiator
    window: binary_sensor.kitchen_window
  - entity: climate.bedroom_radiator
    name: Bedroom
    temperature: sensor.bedroom_temperature
```

### All the options

| Option | What it does | Default |
|---|---|---|
| `title` | The heading on the card | `Heating` |
| `show_header` | The heading, the summary line and the Schedule, Away and All off buttons | `true` |
| `show_today` | The Today clock | `true` |
| `show_timer` | The timer and its Schedule button | `true` |
| `show_away` | The Away button | `true` |
| `show_boost` | The Boost chip on each room | `true` |
| `boost_temp` | The Boost temperature. A room already set higher goes 1° above its setting. | `24` |
| `timer_name` | The name of the timer. Give a second card a different name and it gets its own timer. | `Radiator Card timer` |
| `columns` | Dials per row. `0` fits as many as the width allows. | `0` |

Each radiator takes `entity` (the valve) and, if you want them, `name`, `color`, `temperature` (a room sensor, if the valve's own reading is off), `humidity`, `battery`, `child_lock` and `window`.

## Timer, Boost, Away and windows

- **Timer**: press **⚙ Set up timer** at the top of the card, pick a room, tick Morning / Midday / Evening, set the times and the Warm and Set-back temperatures, and press **Set up timer**. Untick **uses the timer** to leave a room out. The switch at the top of the Schedule pauses it.
- **Boost**: press **Boost** on a room and pick 30 minutes, 1 hour or 2 hours. Press the chip to stop early.
- **Away**: press **Away**, choose when you'll be back and the frost temperature (7° unless you change it), then **Start away**.
- **Windows**: give a radiator a window sensor, then tick **Turn down while a window is open** in the Schedule.

A radiator switched **Off** on the card is always left alone. If more than one thing applies, an open window wins, then Away, then Boost, then the timer.

<p align="center"><img src="images/boost-full.png" alt="A room on Boost with the time left" width="420"> &nbsp; <img src="images/away-on.png" alt="Away on: the blue banner and every radiator at frost protection" width="420"></p>

![The card in a dark theme](images/dark.png)

## Help

The [guide](https://mymediabuild.uk/home-assistant-radiator-card/) has a troubleshooting section and a [live demo](https://mymediabuild.uk/wp-content/uploads/demos/radiator-card/) with pretend radiators. If something doesn't work with your valves, please [open an issue](https://github.com/spikey1965/ha-radiator-card/issues) with your valve's make and integration.

## Licence

GPL-3.0-or-later, see [LICENSE](LICENSE). Copyright (C) 2026 My Media Build. Up to and including v1.0.0 it was released under the MIT licence. Free to use, change and share; changed versions you pass on stay open under the same licence.
