# FleetSync

**The truck tells the garage first.**

FleetSync is a plug-in OBD-II reader plus a garage dashboard for university fleets. The reader watches engine data, location and motion on every trip. When a vehicle starts showing a problem, the garage sees it before a driver has to call it in.

This repository holds the pitch-day demo: a single static page (`index.html`) built around UT Dallas Facilities and its fleet (about 100 trucks and vans and 220 golf carts).

## Run it

Open `index.html` in a browser, or serve the folder with any static host. There is no build step.

- **R** plays the 3D reader introduction.
- **G** starts the 10-step guided demo (Truck 17, running hot after long stops).

## What's in the demo

- Fleet overview, sorted by urgency.
- Vehicle pages with trip-by-trip trends, repair history and service history.
- Diagnostics: stacked signal charts, a zoomable UT Dallas campus map with trip replay, likely causes, and monitor-or-fix next steps.
- Repair scheduling against each department's job calendar.

All vehicle and trip data is sample data. Campus map data © OpenStreetMap contributors (ODbL).

Team 10, UT Dallas Innovation and Entrepreneurship Scholars Program: Joshua Zamora, Abdul-Aleem Mohammed, Taha Tariq.
