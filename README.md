# FleetSync

**The truck tells the garage first.**

FleetSync is a proposed plug-in OBD-II reader plus a garage dashboard for university fleets. The reader would watch engine data, location and motion on each trip. When a vehicle starts showing a problem, the garage could see it before a driver has to call it in.

This repository holds the pitch-day demo: a single static page (`index.html`) built around UT Dallas Facilities and its fleet (about 100 trucks and vans and 220 golf carts).

## Run it

Open `index.html` in a browser, or serve the folder with any static host. There is no build step.

- On first loading the site, the 3D **FleetSync Reader** hardware concept plays over the fleet overview. Click or press **Space**/**Esc** to skip it, or press **R** to replay it at any time outside the guided demo.
- Press **G** to launch the five-step, two-minute guided Truck 17 walkthrough. It requires creating a work order in step 4 and keeps the resulting queue entry visible on **Finish**. The shortcuts have no header buttons.
- Open **Truck 17** from the exception list to show its recent temperature alerts, reported repairs, and full service history.
- Select **View diagnostics** to inspect its telemetry, campus trip map, and suggested maintenance actions. The map supports wheel zoom and drag panning.
- Choose **In stock** or **Needs to be ordered** under part availability. Creating a work order updates the fleet queue in the current browser session.
- Use **Export as CSV** in diagnostics or the map panel to download trip data.

## What's in the demo

- Fleet overview, sorted by urgency.
- Vehicle pages with trip-by-trip trends, a separate problem-focused repair history, and fuller preventive service and inspection records for trucks, vans, and carts.
- Diagnostics: stacked signal charts, a zoomable UT Dallas campus map with trip replay, likely causes, and monitor-or-fix next steps.
- Repair scheduling against each department's job calendar.

All vehicle, trip, repair, and service data is sample data. Campus map data © OpenStreetMap contributors (ODbL).

The prototype is not connected to UT Dallas systems, does not include an installed reader, and does not send live telemetry, notifications, work orders or parts orders. Monitoring, work orders and repair scheduling only change the sample state in the open page.

Team 10, UT Dallas Innovation and Entrepreneurship Scholars Program: Joshua Zamora, Abdul-Aleem Mohammed, Taha Tariq.

## Credits

- `assets/door-logo.svg`: UT Dallas institutional wordmark from the [UT Dallas Brand Standards website](https://brand.utdallas.edu/graphics-visual-identity/institutional-marks/), shown in white on the green truck.

- Truck: "2020 Chevrolet Silverado 1500 RST" by Outlaw Games, from Sketchfab (https://sketchfab.com/3d-models/2020-chevrolet-silverado-1500-rst-d4acf44cf9ea43f086038c9cd0e3bd0d), free for non-commercial use (check the model page for the exact terms). Compressed with glTF-Transform (meshopt) into `assets/truck.glb`; repainted, maker emblems covered or hidden, driver door animated.
- `assets/meshopt_decoder.js`: meshoptimizer decoder by Arseny Kapoulkine, MIT License.
- `assets/GLTFLoader.js`: three.js r128 (MIT).
