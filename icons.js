// Clean, recognizable side-profile SVG silhouettes for all 17 ROB RUN base weapons (original vector art)

const WEAPON_SVGS = {
  // M4 / HK416 tactical carbine with rail, optic, curved STANAG mag, collapsible stock
  'SR Reaper': `
    <path d="M5 11h12v7l-12 2zM17 11h38v5H17zM55 12.5h22v2H55zM77 12h4v3h-4zM31 7h11v4H31zM36 16h7l-2 9h-6zM23 16h5l-2 8h-4zM45 16h4v5h-4z" />
  `,
  // Compact 5.56 tactical carbine (ACR / short barrel, folding stock, curved mag)
  'RC 5.56': `
    <path d="M7 10h13v8l-13 1zM20 10h34v6H20zM54 12h18v2.4H54zM72 11.4h4v3.6h-4zM30 7.5h12v2.5H30zM38 16h6.5l-1.5 9h-5.5zM25 16h5l-2 8h-4z" />
  `,
  // Classic AK-74 (sloped wood/polymer stock, iconic curved banana mag, angled gas tube, front sight post)
  'KL-545': `
    <path d="M4 12l16-1v6L4 21zM20 11h31v5.5H20zM51 12.2h26v2H51zM51 9.5h16l3 2.7H51zM73 8.5h2v4h-2zM37 16.5h6.5l3 9.5h-6l-3.5-9.5zM25 16.5h5l-2.5 8h-4.5z" />
  `,
  // FN SCAR-H (boxy upper receiver, heavy boot stock, straight 7.62 mag, elevated rail optic)
  'Star-H': `
    <path d="M5 10h15v9l-15 1.5zM20 9.5h36v7H20zM56 12h20v2.2H56zM76 11.2h4.5v3.8H76zM30 6.5h15v3H30zM38 16.5h7v9.5h-7zM25 16.5h5l-2 8h-4.5z" />
  `,
  // M249 SAW LMG (bulky receiver, big ammo box mag, carry handle, heavy barrel + folded bipod)
  'LM 249': `
    <path d="M4 11h14v7.5L4 20zM18 9h38v8H18zM56 11.5h24v2.6H56zM80 10.8h4v4h-4zM31 5.5h12v3.5H31zM36 17h12v9H36zM23 17h5l-2 7.5h-4zM59 14h2.5l4 7h-2.5z" />
  `,
  // Mk14 EBR / M14 long marksman rifle with sniper scope & long barrel
  'DRM-14': `
    <path d="M3 13l17-1.5v5.5L3 20.5zM20 11.5h34v5H20zM54 12.5h29v2H54zM29 6.5h19v3.2H29zM33 9.7h2v2h-2zM42 9.7h2v2h-2zM38 16.5h7v7h-7zM26 16.5h5l-2 7h-4z" />
  `,
  // Kriss Vector (distinctive dropped angled mag housing ahead of trigger + boxy upper + skeleton stock)
  'AP Scalar': `
    <path d="M12 10h14v2.5H15v4h11v2.5H12zM26 9.5h34v6H26zM60 11.5h10v2.5H60zM43 15.5h13l-4 11h-6.5l1.5-5.5H43zM31 15.5h5l-2 8.5h-4.5zM37 7h9v2.5h-9z" />
  `,
  // FN P90 (unmistakable bullpup thumbhole body, top horizontal mag, snub nose)
  'PDW90': `
    <path d="M14 10h44l5 3v4.5l-4 2.5H47l-3-4H33l-4 5.5H14V10zm7 4.5v3.5h8v-3.5h-8zm16 0v3h9v-3h-9zM26 7.8h28v2.2H26zM63 13.5h5v2.2h-5z" />
  `,
  // HK MP7 (compact PDW, mag inside central pistol grip, folding front grip, wire stock)
  'JP-7': `
    <path d="M14 11.5h12v1.8H16v3.4h10v1.8H14zM26 9.5h33v6.5H26zM59 11.5h11v2.4H59zM34 16h6.5l-2 10.5h-5.5zM50 16h3.5v6.5H50zM36 7h9v2.5h-9z" />
  `,
  // UMP-45 (boxy SMG receiver, folding skeleton stock, long vertical/slightly angled stick mag)
  'CB45': `
    <path d="M10 10h15v2.2H13v4.6h12V19H10zM25 9.5h33v6.5H25zM58 11.8h12v2.4H58zM42 16h5.5l1 10.5H43zM29 16h5l-2 8h-4.5zM35 7h10v2.5H35z" />
  `,
  // MAC-10 (compact boxy machine pistol with long extended vertical grip magazine & short suppressor/barrel)
  'MC-10': `
    <path d="M26 9.5h28v7.5H26zM54 11.5h11v3.2H54zM36 17h7l-1.5 10h-6zM18 11.5h8v1.6h-6v3.2h6v1.6h-8z" />
  `,
  // Mossberg 500 pump-action shotgun (long slender barrel + underbarrel tube + pump forend + classic rifle stock)
  'Harris 500': `
    <path d="M4 14l18-2.5v5.5L4 21zM22 11h24v5H22zM46 11h36v2.2H46zM46 13.8h29v2H46zM50 13.4h15v3.4H50z" />
  `,
  // Tactical combat semi-auto shotgun (pistol grip + tactical stock + thick ventilated barrel & under-tube)
  'ORDR-12': `
    <path d="M6 11h16v6.5L6 19.5zM22 10.5h28v5.5H22zM50 11h31v2.4H50zM50 14h26v2H50zM26 16h5l-2.5 8h-4.5zM34 8h10v2.5H34z" />
  `,
  // Saiga-12 / TAG-12k mag-fed automatic shotgun (AK-style body + chunky wide box magazine!)
  'TAG-12k': `
    <path d="M5 11.5h15v6.5L5 19.5zM20 10.5h33v6H20zM53 11.5h25v2.8H53zM78 10.8h4v4h-4zM38 16.5h9l1 9.5h-9zM25 16.5h5l-2.2 8h-4.5zM32 8h11v2.5H32z" />
  `,
  // DP-9 standard semi-auto 9mm pistol
  'DP-9': `
    <path d="M27 8.5h32v5.5H27zM30 14h22v2.2H39l-2.5 10h-8.5l3-10H30zM38 16.2h6v3.5h-6v-1.2h4.2v-1.1H38z" />
  `,
  // LBR44 classic .44 Magnum revolver (distinctive cylinder drum + long barrel + curved revolver grip)
  'LBR44': `
    <path d="M26 10h15v7H26zM31 10.5h8v6h-8zM41 9.5h25v3.5H41zM63 7.8h2.5v2H63zM24 14.5h9l-4 11.5h-6.5l3-8.5zM35 17h6.5v3.5H35v-1.2h4.5v-1.1H35z" />
  `,
  // Vulture 50 Desert Eagle (chunky heavy triangular muzzle slide + large frame)
  'Vulture 50': `
    <path d="M24 7.5h39l-2 6.8H24zM27 14.3h24v2.3H39l-3 10.2h-9.5l3.5-10.2H27zM37 16.6h7v3.6h-7v-1.3h5v-1h-5z" />
  `
};

export function getWeaponIconSVG(baseName, className = 'wep-icon') {
  const path = WEAPON_SVGS[baseName] || WEAPON_SVGS['SR Reaper'];
  return `<svg class="${className}" viewBox="0 0 88 28" fill="currentColor" aria-hidden="true">${path}</svg>`;
}
