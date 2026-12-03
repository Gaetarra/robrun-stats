# ROB RUN — Hidden Stats & Mechanics Database (v0.7.0)

**Live Site:** https://gaetarra.github.io/robrun-stats/

An open-source, zero-dependency static web application documenting the hidden weapon, armor, vehicle, and driving-augmentation stats in **ROB RUN (v0.7.0)**.

## What's Included

- **Weapons Database (`data/weapons.json`)**: All 46 Mk1–Mk3 weapon variants across 17 base weapons with hidden ADS speed (`In/Out`), equip speed, official reload-cancel timings (`MinReloadCastTime`), true ADS spread (`±cm @ 50m` and degrees), first-10-shot recoil climb/rates, and optics zoom.
- **Weapon 1v1 & Recoil Lab**:
  - **Interactive 3D Looty Bay Street Firing Range (Three.js)** with 1:1 meter scale (`1.8 m` target + SUV + distance markers), 3rd-Person / 1st-Person ADS (true weapon FOV) / Free 3D Orbit cameras, live ADS spread rings, and an animated **10-shot 20 Hz tracer burst simulator**.
  - Live distance slider (`0–160 m`) + **Body Armor** TTK calculator (verified `100` Base HP, `25 AP/segment`, `0%` bleed-through, `25%` damage block on Bastion Body Armor = `234` total EHP).
  - Interactive **30-Shot 2D Spray Pattern**, **Damage/TTK Falloff** (`0–60 m` & `0–160 m` zoom + hover tooltips), and **20 Hz ADS Spread Bloom** simulator (plus 8-pellet Shotgun rings).
- **Vehicles & Augmentation Builder (`data/cars.json`)**:
  - **Interactive 3D Street U-Turn & High-Speed Spin-Out Arena (Three.js)** using each car's exact wheelbase, wheel size, ground clearance, drive bias, and Front-vs-Rear tire grip balance.
  - All 8 player vehicles with exact per-car augmentation bonuses (`ECU`, `Turbo Kit`, `Intercooler`, `Steering Rack`, `Brake/Racing Rotor`, `Trunk Bags`, `Cargo Rack`).
  - Live **60 Hz Gearbox Acceleration Simulator** (`0 → Top Speed` curve with real gearshift pauses) and **Tire Slip-Angle Grip Curve** showing the zero-slip handling clamp threshold.
  - Exposes hidden physics realities (e.g., Intercooler == Turbo Kit and stacks additively; Brake/Racing Rotors only apply to locked wheels; Steering Rack only boosts lateral tire stiffness without shrinking turn radius; fake dealership UI bars).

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

## License

MIT — see [LICENSE](./LICENSE). Includes [Three.js](https://threejs.org/) (`vendor/three.module.min.js`, MIT License).
