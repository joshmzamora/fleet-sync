# FleetSync

**The truck tells the garage first.**

FleetSync is a plug-in OBD-II reader plus a garage dashboard for university fleets. The reader watches engine data, location, and motion on every trip. When a vehicle starts showing a problem, the garage sees it before a driver has to call it in.

This repository holds the pitch-day demo: a single static page (`index.html`) built around UT Dallas Facilities and its fleet (about 100 trucks and vans and 220 golf carts).

## Run it

Open `index.html` directly in a browser, or serve the folder with any static host. There is no build step.

- **Search (`/`)** jumps straight to any unit, model, department, or open issue from the top bar.
- **Guided demo (`G`)** walks through the 10-step Truck 17 diagnosis flow.
- **3D Reader (`R`)** launches the interactive 3D OBD-R1 reader hardware view.

## What's in the demo

- **Fleet overview**: Status KPIs sorted by urgency, queue cards (`Being monitored`, `Parts on order`, `Scheduled for the garage`), and quick-filtering.
- **Vehicle pages**: Rotating 3D vehicle preview, odometer/usage summary, clickable trip-by-trip trend chart, repair history, and service history.
- **Diagnostics**: Synchronized multi-signal charts, floating signal catalog popover, docked UT Dallas campus map with animated trip replay, ranked root causes with clickable trip scatter plot, and Monitor-or-Fix next steps.
- **Scheduling**: Direct-click 10-day department job calendar paired with conflict/fit recommendations and parts gating.

All vehicle and trip data is sample data. Campus map data © OpenStreetMap contributors (ODbL).

Team 10, UT Dallas Innovation and Entrepreneurship Scholars Program: Joshua Zamora, Abdul-Aleem Mohammed, Taha Tariq.
