# FleetSync

**The truck tells the garage first.**

FleetSync is a proposed plug-in OBD-II reader plus a garage dashboard for university fleets. The reader would watch engine data, location and motion on each trip. When a vehicle starts showing a problem, the garage could see it before a driver has to call it in.

This repository holds the pitch-day demo: a single static page (`index.html`) built around UT Dallas Facilities and its fleet (about 100 trucks and vans and 220 golf carts).

## Run it

Open `index.html` in a browser, or serve the folder with any static host. There is no build step.

- The app opens directly to the fleet overview.
- Click **Pitch demo** or press **G** for the five-step, two-minute Truck 17 walkthrough.
- Click **Reader concept** or press **R** to open the optional 3D hardware concept.
- Starting the pitch demo resets its sample state; Finish leaves the sample work order visible until reload or the next run.

## What's in the demo

- Fleet overview, sorted by urgency.
- Vehicle pages with trip-by-trip trends, repair history and service history.
- Diagnostics: stacked signal charts, a zoomable UT Dallas campus map with trip replay, likely causes, and monitor-or-fix next steps.
- Repair scheduling against each department's job calendar.

All vehicle and trip data is sample data. Campus map data © OpenStreetMap contributors (ODbL).

The prototype is not connected to UT Dallas systems, does not include an installed reader, and does not send live telemetry, notifications, work orders or parts orders. Monitoring, work orders and repair scheduling only change the sample state in the open page.

Team 10, UT Dallas Innovation and Entrepreneurship Scholars Program: Joshua Zamora, Abdul-Aleem Mohammed, Taha Tariq.
