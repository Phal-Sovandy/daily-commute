// Real-world layout. Units: metres. Origin: 11.65365N 104.91155E.
// Map points are written [east, north]; world space is x = east, z = -north, y = up.
// Road geometry (c) OpenStreetMap contributors (ODbL); campus buildings measured from aerial imagery.
const rad = d => (d * Math.PI) / 180;

export const NB = [
  // National Road 6, northbound carriageway centreline (driving direction)
  [1198, -2493],
  [1095.5, -2303],
  [1063, -2229.5],
  [1036, -2163],
  [979.5, -2006],
  [948, -1919],
  [914.5, -1826.5],
  [892.5, -1766.5],
  [855.5, -1663],
  [837.5, -1613.5],
  [806.5, -1531.5],
  [779, -1464],
  [717.5, -1327],
  [658, -1194.5],
  [647.5, -1171.5],
  [625, -1118],
  [599, -1060],
  [572.5, -1000.5],
  [479, -792],
  [424, -671],
  [393, -602],
  [364.5, -536.5],
  [360, -523],
  [339.5, -457.5],
  [335.5, -442],
  [323, -386.5],
  [311, -321],
  [295, -233],
  [277, -132],
  [269.5, -92.5],
  [258.5, -31.5],
  [246, 39],
  [229.5, 128.5],
  [217.5, 195.5],
  [199.5, 291.5],
  [186, 367],
  [178, 457],
];
export const SB = [
  // southbound carriageway (driving direction: north to south)
  [162, 457],
  [172, 364.5],
  [183.5, 302],
  [210.5, 150],
  [223.5, 78],
  [231.5, 35],
  [247, -47.5],
  [256, -95],
  [263, -134.5],
  [276, -208],
  [306, -376.5],
  [313.5, -410],
  [324.5, -460],
  [334.5, -492.5],
  [350, -541.5],
  [379.5, -608],
  [425.5, -710],
  [465, -798],
  [516, -912],
  [558, -1006],
  [584.5, -1066],
  [634, -1177.5],
  [643.5, -1200.5],
  [703.5, -1333],
  [764.5, -1469.5],
  [793, -1536.5],
  [823, -1619.5],
  [842, -1671.5],
  [896, -1819.5],
  [932, -1918],
  [979, -2047],
  [1025, -2174],
  [1071.5, -2285],
  [1099, -2339],
  [1186, -2499.5],
];
// Southern half of National Road 6, from the Chroy Changvar roundabout. NB_S joins the start of NB; SB_S joins the end of SB.
export const NB_S = [
  [1755, -7088],
  [1759, -7075],
  [1770, -7062],
  [1791, -7048],
  [1805, -7031],
  [1830, -6995],
  [1861, -6941],
  [1903, -6869],
  [1981, -6735],
  [2031, -6648],
  [2063, -6589],
  [2078, -6550],
  [2089, -6507],
  [2097, -6460],
  [2099, -6430],
  [2100, -6374],
  [2100, -6215],
  [2099.5, -5988],
  [2096, -5836],
  [2088, -5785],
  [2068, -5695],
  [2042, -5590],
  [2018, -5492],
  [1986, -5364],
  [1956, -5241],
  [1918, -5085],
  [1895, -4992],
  [1862, -4856],
  [1835, -4745],
  [1796, -4589],
  [1744, -4373],
  [1721, -4283],
  [1670, -4072],
  [1637, -3935],
  [1611, -3829],
  [1569, -3659],
  [1525, -3475],
  [1494, -3350],
  [1463, -3223],
  [1419, -3048],
  [1390, -2928],
  [1360, -2818],
  [1337, -2755],
  [1309, -2698],
  [1264, -2615],
  [1231, -2553],
  [1198, -2493],
];
export const SB_S = [
  [1186, -2499.5],
  [1216.5, -2554],
  [1252.5, -2620],
  [1296.5, -2703.5],
  [1324, -2760.5],
  [1347.5, -2822.5],
  [1377, -2931.5],
  [1406.5, -3051],
  [1449.5, -3226.5],
  [1479.5, -3346.5],
  [1511.5, -3479],
  [1554, -3659],
  [1598, -3832],
  [1625, -3938],
  [1658, -4074],
  [1708, -4283],
  [1731, -4371],
  [1783, -4592],
  [1822, -4748],
  [1848, -4859],
  [1882, -4996],
  [1905, -5089],
  [1943, -5245],
  [1973, -5371],
  [2004, -5498],
  [2028, -5594],
  [2055, -5699],
  [2075, -5788],
  [2082, -5838],
  [2085.5, -5988],
  [2087, -6215],
  [2086.5, -6374],
  [2086, -6430],
  [2083, -6462],
  [2076, -6506],
  [2061, -6559],
  [2022, -6639],
  [1969, -6728],
  [1851, -6932],
  [1812, -6996],
  [1786, -7032],
  [1769, -7046],
  [1751, -7053],
  [1733, -7055],
];
export const NBF = [...NB_S, ...NB.slice(1)],
  SBF = [...SB, ...SB_S.slice(1)]; // whole highway in driving direction

// West route: National Road 5, the cable bridge over the Tonle Sap, Sovann Machar Boulevard, then NR6 at [1835,-4745]
export const WE = [
  [618, -4806],
  [650, -4884],
  [668, -4930],
  [681, -4947],
  [701, -4948],
  [791, -4932.5],
  [1301, -4857],
  [1373, -4846],
  [1442, -4832],
  [1496, -4822],
  [1514, -4821],
  [1534, -4825],
  [1539, -4832],
  [1555, -4843],
  [1568, -4845],
  [1580, -4843],
  [1590, -4838],
  [1598, -4830],
  [1604, -4818],
  [1623, -4805],
  [1640, -4793],
  [1669, -4781],
  [1724, -4770],
  [1819, -4751],
]; // eastbound
export const EW = [
  [1822, -4741],
  [1724, -4760],
  [1669, -4772],
  [1638, -4776],
  [1616, -4776],
  [1590, -4775],
  [1576, -4769],
  [1564, -4768],
  [1553, -4771],
  [1542, -4778],
  [1533, -4790],
  [1513, -4804],
  [1495, -4810],
  [1441, -4820],
  [1372, -4835],
  [1299, -4846],
  [789, -4921.5],
  [698, -4936],
  [672, -4941],
  [586, -4959],
]; // westbound
export const W_WIDTH = 9.5;
export const RING_W = { at: [1567.5, -4807], r: 38, w: 12 }; // Sovann Machar roundabout: r = road centreline radius; statue on the island
export const RING_S = { at: [1694.5, -7104], r: 62, w: 14 }; // Chroy Changvar roundabout: palm garden island
export const C_ROAD = [
  [1670, -6871],
  [1685, -6930],
  [1701, -6976],
  [1716, -7023],
  [1722, -7046],
]; // OCIC Boulevard into the southern roundabout (two way, 10 m)
export const STUBS = [
  // side roads that can be seen but lead out of the map: [points, width]
  [
    [
      [1635, -7122],
      [1440, -7205],
      [1100, -7337],
    ],
    22,
  ],
  [
    [
      [1755, -7099],
      [1784, -7111],
      [1830, -7121],
      [1925, -7147],
      [2090, -7205],
    ],
    10,
  ],
  [
    [
      [1664, -7159],
      [1700, -7245],
      [1764, -7403],
    ],
    9,
  ],
  [
    [
      [1646, -7066],
      [1582, -6973],
      [1520, -6867],
    ],
    8,
  ],
  [
    [
      [1558, -4771],
      [1545, -4745],
      [1514, -4591],
      [1467, -4417],
    ],
    16,
  ],
  [
    [
      [1572, -4845],
      [1590, -4877],
      [1618, -5085],
      [1645, -5400],
    ],
    16,
  ],
  [
    [
      [2100, -6100],
      [2160, -6108],
      [2330, -6135],
    ],
    9,
  ],
  [
    [
      [660, -4890],
      [622, -4797],
      [583, -4690],
    ],
    9,
  ],
  [
    [
      [690, -4950],
      [716, -5060],
      [733, -5128],
    ],
    16,
  ],
  [
    [
      [640, -4950],
      [586, -4959],
      [425, -4980],
    ],
    9,
  ],
];
// The cable bridge rises over the river: deck height at a world position, 0 everywhere else
const BR = [
  [735, -4937],
  [1372, -4841],
];
// Raised ground behind the campus kerbs: the lawn with the CADT letters and the grass under the rain trees stand one kerb higher than the roads.
export const KERB = 0.17;
export const RAISED = [
  [
    [-31.07, 34.65],
    [8.9, 43.9],
    [12.7, 24.3],
    [-25.19, 14.87],
  ],
  [
    [-22.3, 5.18],
    [22.47, 16.35],
    [33.38, -27.39],
    [-7.56, -37.9],
    [-17.99, -5.9],
    [-21.98, 4.05],
  ],
];
export function raisedGap(x, z) {
  let best = -1e9;
  const n = -z;
  for (const P of RAISED) {
    let d = 1e9;
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length],
        ex = b[0] - a[0],
        en = b[1] - a[1],
        t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (n - a[1]) * en) / (ex * ex + en * en)));
      d = Math.min(d, Math.hypot(x - a[0] - ex * t, n - a[1] - en * t));
    }
    best = Math.max(best, inPoly(x, z, P) ? d : -d);
  }
  return best;
} // metres inside (+) or outside (-) the nearest raised lawn
export const PROMENADE = 9.2; // width of the paved walk along the front of IDG
export const IDG_Y = 0.72; // height of the IDG floor above the road: four steps
export const TERRACE = { x0: -25, xc: -12.4, x1: 5.6, deep: 2.6, out: 3.62, roof: -9.6, ramp: 13.4 }; // raised terrace on its front: roofed canteen seating from x0 to xc, open landing from xc to x1 with one wide stair down to the road (deep to out)
export const CANTEEN = { x0: -24.2, x1: -10.8, depth: 7.2, floor: 0.02 }; // canteen on the ground floor of IDG, in the building's own frame: the end nearest the volleyball road
export const CANTEEN_TABLES = [
  [-18.8, 1.9],
  [-12.6, 1.8],
  [-18.8, 4],
  [-16.1, 4],
  [-13.3, 4],
  [-18.8, 6.1],
  [-16.1, 6.1],
  [-13.3, 6.1],
]; // [along, depth from the glass]
export const CANTEEN_OUT = [
  [-23.3, 2.45],
  [-20.8, 2.45],
  [-18.3, 2.45],
  [-14.6, 2.45],
]; // tables under the roof outside
export const HILL = { at: [23, -12.4], r: 6.3, top: 1.1, h: 1.55 }; // small grass hill in front of IDG, with the little satellite dish on its flat top
export function hill(x, z) {
  const d = Math.hypot(x - HILL.at[0], z + HILL.at[1]);
  if (d >= HILL.r) return 0;
  const t = Math.min(1, (HILL.r - d) / (HILL.r - HILL.top));
  return HILL.h * t * t * (3 - 2 * t);
}
export const lift = (x, z) =>
  x < -34 || x > 41 || z < -46 || z > 40 ? 0 : raisedGap(x, z) > 0 ? KERB + hill(x, z) : 0;
export function elev(x, z) {
  if (z < 200) {
    if (x < -34 || x > 41 || z < -46 || z > 40) return 0;
    const t = Math.max(0, Math.min(1, (raisedGap(x, z) + 0.22) / 0.44));
    return KERB * t * t * (3 - 2 * t) + hill(x, z);
  }
  return bridgeElev(x, z);
}
function bridgeElev(x, z) {
  const n = -z,
    dx = BR[1][0] - BR[0][0],
    dn = BR[1][1] - BR[0][1],
    l = Math.hypot(dx, dn),
    a = ((x - BR[0][0]) * dx + (n - BR[0][1]) * dn) / l,
    d = ((x - BR[0][0]) * dn - (n - BR[0][1]) * dx) / l;
  if (a <= 0 || a >= l || Math.abs(d) > 15) return 0;
  const t = Math.min(a, l - a) / 215;
  return t >= 1 ? 9.5 : 9.5 * t * t * (3 - 2 * t);
}
export const RIVER_W = [
  [712, -4328],
  [775, -4535],
  [835, -4796],
  [856, -5066],
  [876, -5460],
  [887, -5753],
  [851, -6871],
  [935, -7369],
  [1100, -7700],
  [1600, -7700],
  [1362, -7270],
  [1238, -7016],
  [1201, -6592],
  [1225, -6218],
  [1273, -5620],
  [1252, -5319],
  [1234, -4914],
  [1221, -4826],
  [1156, -4546],
  [1027, -4134],
  [749, -3672],
  [430, -3196],
  [100, -2790],
  [-250, -2520],
  [-200, -3000],
  [400, -3700],
];
export const RIVER_E = [
  [745, 480],
  [768, 112],
  [839, -225],
  [898, -402],
  [1060, -1099],
  [1500, -2400],
  [1900, -3600],
  [2060, -4300],
  [2330, -5100],
  [2640, -6025],
  [2760, -6677],
  [2900, -7700],
  [4600, -7700],
  [4300, -6025],
  [3200, -2400],
  [2200, 480],
];
export const JUNCTIONS = [
  [300, -383],
  [1031, -2168],
  [1829, -4748],
  [2093.5, -6100],
]; // signalled junctions on NR6
export const SPAWNS = {
  bridge: { name: 'Kilometre 6 bridge', note: 'West bank, over the cable bridge', at: [650, -4884], via: 'west' },
  chroy: { name: 'Chroy Changvar, NR6', note: 'All of National Road 6', at: [1818, -7013], via: 'nb' },
  garden: { name: 'Chroy Changvar roundabout', note: 'Round the palm garden first', at: [1701, -6976], via: 'ring' },
  near: { name: 'Prek Leap (short)', note: 'The last 2.5 km', at: null, via: 'nb' },
};
export const NR6_WIDTH = 10.5; // 3 lanes each way, ~4 m planted median between
export const UTURN = [
  [246, 39],
  [231.5, 35],
]; // median opening just north of the access lane
export const BRIDGE = { from: -95, to: -132 }; // north coords of the small NR6 bridge over the ditch

export const LANE = [
  // concrete access lane from NR6 (southbound side) west past the campus gate
  [247, -47.5],
  [98.5, -88],
  [10.5, -111],
  [-58.5, -129],
  [-292, -184.5],
  [-446, -224],
];
export const LANE_WIDTH = 7;

// Campus roads
export const CAMPUS_ROADS = [
  {
    name: 'main',
    w: 6,
    pts: [
      [10.5, -111],
      [4.5, -86.5],
      [-6.5, -51.5],
      [-21, -7],
      [-25, 3],
      [-36, 40],
      [-53, 88],
      [-55, 96],
      [-48, 103],
      [-30, 108],
      [-2, 115],
    ],
  },
  {
    name: 'south',
    w: 6,
    pts: [
      [-35, 37],
      [8, 47],
      [13, 52],
    ],
  },
  {
    name: 'yard',
    w: 9,
    pts: [
      [4.5, -86.5],
      [62, -71],
    ],
  }, // paved forecourt south of IDT
  {
    name: 'northlot',
    w: 16,
    pts: [
      [-6.5, -46],
      [44, -33],
    ],
  }, // car park between IDT and the grove
  {
    name: 'court',
    w: 9.9,
    pts: [
      [-26.66, 9.3],
      [23.2, 21.74],
    ],
  }, // concrete road between the CADT letters and the tables under the trees; the volleyball net stands across it
  {
    name: 'iclot',
    w: 12,
    pts: [
      [-46, 99],
      [-4, 110],
    ],
  }, // car park behind the Innovation Center
];

// Perimeter wall, cream concrete. GATE is the gap on the lane side.
export const WALL = [
  [
    [4.5, -105.5],
    [-1.5, -86],
    [-12.5, -51],
    [-27, -7],
    [-41, 41],
    [-59, 90],
    [-62, 107],
    [20, 127],
    [79.5, -86.5],
    [16.5, -103.5],
  ],
];
export const GATE = { at: [10.5, -105], width: 11, rot: rad(14) }; // sign wall stands just EAST of the gate, facing the lane

// Buildings. at=[east,north] of footprint centre, rot = THREE rotation.y. Local frame: front faces +z, right-hand side
// (as seen by someone standing in front, looking at it) is +x, footprint is w (x) by d (z), ground is y=0.
export const B = {
  IC: { at: [-11, 71], rot: rad(14), w: 50, d: 31, name: 'Innovation Center' }, // front faces south, over the lawn
  IDT: { at: [35, -60], rot: rad(16), w: 55, d: 19, name: 'Institute of Digital Technology' }, // front faces south, to the gate
  IDG: { at: [45.7, -6.8], rot: rad(-76), w: 57, d: 15.5, name: 'Institute of Digital Governance' }, // front faces west, to the grove
  CAFE: { at: [30.2, 41.4], rot: rad(-76), w: 26, d: 17, name: 'Dormitory' }, // front faces west, to the lawn
};
export const LETTERS = { at: [-9.85, 24.4], rot: rad(14), width: 13, height: 2.6 }; // big blue CADT letters, read from the south
export const LAWN = [
  [-31, 30],
  [8, 40],
  [12.7, 24.2],
  [-25.9, 14.6],
];
export const GROVE = [
  [-20, 5],
  [30, 18],
  [34, -26],
  [-5, -37],
]; // dense mature rain trees
export const COURT = { at: [21, 73], rot: rad(14), w: 14, d: 26 }; // basketball court east of IC
export const DISH = { at: [9, 109], dia: 16 }; // giant satellite dish
export const VOLLEY = { at: [-5.8, 14.5], rot: rad(104), w: 8.2, d: 15 }; // volleyball net and lines on the 'court' road, long side parallel to the letters
export const LOT1 = {
  pts: [
    [-6.5, -46],
    [44, -33],
  ],
  from: 8.4,
  bay: 2.7,
  off: 5.4,
  north: 12,
  south: 14,
}; // Car Park 1, behind IDT: first bay line, bay width, bay centre either side of the aisle, bays per side
export const START = { s: 262 }; // metres along NB where the player spawns
export const PARK = { at: [-20, 102.5], rot: rad(14), w: 9, d: 7 }; // goal: parking bay behind the Innovation Center

// ---- helpers ----
export const V = (p, y = 0) => ({ x: p[0], y, z: -p[1] });
export function path(pts) {
  // arc-length parametrised polyline in WORLD x,z
  const P = pts.map(p => [p[0], -p[1]]),
    L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const length = L[L.length - 1];
  const seg = s => {
    let a = 0,
      b = L.length - 2;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (L[m] <= s) a = m;
      else b = m - 1;
    }
    return a;
  };
  return {
    pts: P,
    length,
    cum: L,
    // position at distance s, shifted `off` metres to the RIGHT of travel. heading: yaw so that a model facing +z travels along the path
    at(s, off = 0) {
      s = Math.max(0, Math.min(length, s));
      const i = seg(s),
        a = P[i],
        b = P[i + 1],
        l = L[i + 1] - L[i],
        t = (s - L[i]) / l;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l;
      return {
        x: a[0] + (b[0] - a[0]) * t - dz * off,
        z: a[1] + (b[1] - a[1]) * t + dx * off,
        dx,
        dz,
        heading: Math.atan2(dx, dz),
      };
    },
    nearest(x, z) {
      let best = { d: 1e9 };
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i],
          b = P[i + 1],
          ex = b[0] - a[0],
          ez = b[1] - a[1],
          l2 = ex * ex + ez * ez;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l2)),
          px = a[0] + ex * t,
          pz = a[1] + ez * t,
          d = Math.hypot(x - px, z - pz);
        if (d < best.d) best = { d, s: L[i] + t * Math.sqrt(l2), side: Math.sign(ex * (z - pz) - ez * (x - px)) };
      }
      return best;
    },
  }; // side>0: right of travel
}
export function inPoly(x, z, poly) {
  const n = -z;
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a[1] > n !== b[1] > n && x < ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export function rng(seed = 1) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
