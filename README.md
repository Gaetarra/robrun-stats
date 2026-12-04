# ROB RUN — Hidden Stats & Mechanics Database (v0.7.0)

**Live Site:** https://gaetarra.github.io/robrun-stats/

An open-source, zero-dependency static web application documenting the hidden weapon, armor, vehicle, and driving-augmentation stats in **ROB RUN (v0.7.0)**.

## What's Included

- **Weapons Database (`data/weapons.json`)**: All 46 Mk1–Mk3 weapon variants across 17 base weapons with official 2D weapon thumbnails, hidden ADS speed (`In/Out`), equip speed, official reload-cancel timings (`MinReloadCastTime`), true ADS spread (`±cm @ 50m` and degrees), first-10-shot recoil climb/rates, and optics zoom.
- **Weapon 1v1 & Recoil Lab**:
  - Live distance slider (`0–160 m`) + **Body Armor** TTK calculator (verified `100` Base HP, `25 AP/segment`, `0%` bleed-through, `25%` damage block on Bastion Body Armor = `234` total EHP) including **mid-fight reload time** (full or reload-cancel toggle, plus shell-by-shell tube shotgun reloads) whenever shots-to-kill exceed magazine size.
  - **2D Target Spread Cone & Full-Mag Dispersion Simulator** (ADS vs Hipfire standing/moving, exact 20 Hz bloom and max spread cone simulated strictly up to each weapon's magazine size on a true-scale 1.8 m silhouette).
  - Interactive **Full-Magazine 2D Spray Pattern**, **Damage/TTK Falloff** (`0–60 m` & `0–160 m` zoom + hover tooltips showing mid-fight reload cliffs), and **Magazine-Bounded 20 Hz ADS Spread Bloom** simulator (plus 8-pellet Shotgun rings).
- **Vehicles & Augmentation Builder (`data/cars.json`)**:
  - **2D Top-Down Street U-Turn & High-Speed Spin-Out Simulator** showing exact turning circles over a `10 m` 2-lane street and Front-vs-Rear tire grip spin-out risk.
  - All 11 vehicles (8 player vehicles + 3 police cars: `Longhorn Guard`, `Longhorn Outrider`, and `Longhorn Wild Guard`) with exact per-car augmentation bonuses (`ECU`, `Turbo Kit`, `Intercooler`, `Steering Rack`, `Brake/Racing Rotor`, `Trunk Bags`, `Cargo Rack`) and locked `Stock = Maxed` handling for non-upgradeable vehicles (`Fukurou Spark` & all 3 Police Cars).
  - Live **60 Hz Gearbox Acceleration Simulator** (`0 → Top Speed` curve with real gearshift pauses) and **Tire Slip-Angle Grip Curve** showing the zero-slip handling clamp threshold.
  - Exposes hidden physics realities (e.g., Intercooler == Turbo Kit and stacks additively; Brake/Racing Rotors only apply to SPACEBAR handbrake drift and not regular `S` braking; Steering Rack only boosts lateral tire stiffness without shrinking turn radius; paint-color Handling UI bug).

## Running Locally

Because the site loads clean JSON datasets from `data/` using `fetch()`, run any static server from this directory:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

Or with Node:

```bash
npx serve .
```

## Deploying to GitHub Pages (Zero Build Step)

1. Push this folder to a public GitHub repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **Deploy from a branch**, pick `main` and `/ (root)`, and click **Save**.
4. Your site will be live at `https://<your-username>.github.io/<repo-name>/` in under a minute.

## Updating for Future Patches

All numbers live in three clean JSON files:
- `data/weapons.json`
- `data/cars.json`
- `data/armor.json`

Pull requests for future game updates are welcome!

## License & Fan-Site Notice

Code and UI are licensed under the MIT License — see [LICENSE](./LICENSE).
All ROB RUN weapon/vehicle names and 2D UI thumbnail icons in `img/` are the property of the ROB RUN developers and are included strictly for non-commercial community reference and identification. If the rights holders request removal of any visual assets, they will be removed promptly.
