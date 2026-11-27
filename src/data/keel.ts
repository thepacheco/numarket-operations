export type Kind =
  | "org"
  | "site"
  | "flight"
  | "asset"
  | "person"
  | "load"
  | "document"
  | "signal"
  | "hardware"
  | "candidate"
  | "requisition"
  | "crew";

export type Status = "alert" | "watch" | "ok";
export type LayerId = "sites" | "movement" | "wind" | "hardware" | "people" | "work";

export interface Meta {
  label: string;
  value: string;
}

export interface Entity {
  id: string;
  kind: Kind;
  layer: LayerId;
  name: string;
  short: string;
  summary: string;
  status: Status;
  story: boolean;
  map: boolean;
  lng: number;
  lat: number;
  gx: number;
  gy: number;
  dest?: [number, number];
  airborne?: boolean;
  progress?: number;
  windFrom?: number;
  meta: Meta[];
}

export interface Relation {
  from: string;
  to: string;
  label: string;
}

export interface FeedItem {
  id: string;
  source: string;
  title: string;
  detail: string;
  entityId: string;
}

export interface VaultDoc {
  id: string;
  kind: "email" | "sop" | "file" | "scan";
  title: string;
  excerpt: string;
  entityId: string;
}

export interface Spec {
  id: string;
  title: string;
  trigger: string;
  conditions: string[];
  action: string;
  reads: string[];
  note: string;
  keeps: string;
}

export interface Tenant {
  id: string;
  name: string;
  trade: string;
  pitch: string;
  layout: string;
  brief: string;
  camera: { center: [number, number]; zoom: number; pitch: number; bearing: number };
  entities: Entity[];
  relations: Relation[];
  feed: FeedItem[];
  vault: VaultDoc[];
  prompts: string[];
  presets: Spec[];
}

export const LAYERS: { id: LayerId; label: string }[] = [
  { id: "sites", label: "Sites" },
  { id: "movement", label: "Movement" },
  { id: "wind", label: "Wind" },
  { id: "hardware", label: "Hardware" },
  { id: "people", label: "People" },
  { id: "work", label: "Work" },
];

export type StackId = "ground" | "work" | "signals";

export const STACK: { id: StackId; label: string; layers: LayerId[] }[] = [
  { id: "ground", label: "Ground", layers: ["sites"] },
  { id: "work", label: "Work", layers: ["movement", "hardware", "people", "work"] },
  { id: "signals", label: "Signals", layers: ["wind"] },
];

export function layerLabel(tenant: Tenant, id: LayerId): string {
  if (id === "sites") return tenant.id === "harborline" ? "Client sites" : "Sites";
  if (id === "movement" && tenant.id === "aeroplate") return "Flights";
  if (id === "movement" && tenant.id === "ridgeline") return "Equipment";
  if (id === "movement") return "Stages";
  if (id === "people" && tenant.id === "ridgeline") return "Crews";
  if (id === "people" && tenant.id === "harborline") return "Desk";
  if (id === "hardware") return "Hardware";
  if (id === "wind") return "Signals";
  return "Work";
}

export function layerGroups(tenant: Tenant) {
  const present = new Set(tenant.entities.filter((entity) => entity.map).map((entity) => entity.layer));
  return STACK.map((group) => ({
    id: group.id,
    label: group.label,
    items: group.layers
      .filter((id) => present.has(id))
      .map((id) => ({ id, label: layerLabel(tenant, id) })),
  })).filter((group) => group.items.length > 0);
}

export interface Dept {
  id: string;
  label: string;
  line: string;
  ring: "in" | "out";
  tone: "teal" | "ink" | "glow" | "alert";
  match: (entity: Entity) => boolean;
}

const RULES = (entity: Entity) => entity.kind === "document";

export function departments(tenant: Tenant): Dept[] {
  if (tenant.id === "ridgeline") {
    return [
      { id: "sites", label: "Sites", line: "Where the work actually is.", ring: "in", tone: "ink", match: (e) => e.kind === "site" },
      { id: "gear", label: "Equipment", line: "Cranes and trucks stay put until a task moves them.", ring: "in", tone: "teal", match: (e) => e.kind === "asset" || e.kind === "hardware" },
      { id: "crews", label: "Crews", line: "A headcount at the site, not people walking.", ring: "in", tone: "glow", match: (e) => e.kind === "crew" },
      { id: "rules", label: "Laws", line: "The company's own rules. They live inside.", ring: "in", tone: "ink", match: RULES },
      { id: "signals", label: "Signals", line: "Wind on the crane, not a forecast.", ring: "in", tone: "alert", match: (e) => e.kind === "signal" },
    ];
  }
  if (tenant.id === "harborline") {
    return [
      { id: "clients", label: "Clients", line: "Sites that asked for someone.", ring: "in", tone: "ink", match: (e) => e.kind === "site" },
      { id: "bench", label: "Candidates", line: "Stages, not dots walking a map.", ring: "in", tone: "teal", match: (e) => e.kind === "candidate" },
      { id: "roles", label: "Roles", line: "The open seat.", ring: "in", tone: "glow", match: (e) => e.kind === "requisition" },
      { id: "desk", label: "Desk", line: "Who can make the call.", ring: "in", tone: "teal", match: (e) => e.kind === "person" },
      { id: "rules", label: "Laws", line: "The SLA and the cert rule. Inside the company.", ring: "in", tone: "ink", match: RULES },
    ];
  }
  return [
    { id: "flights", label: "Flights", line: "The only things that move.", ring: "in", tone: "teal", match: (e) => e.kind === "flight" || e.kind === "load" },
    { id: "ramp", label: "Ramp", line: "Trucks and probes stay where the signal put them.", ring: "in", tone: "alert", match: (e) => e.kind === "asset" || e.kind === "hardware" },
    { id: "sites", label: "Sites", line: "Commissary, ramp, yard.", ring: "in", tone: "ink", match: (e) => e.kind === "site" },
    { id: "people", label: "People", line: "Who can release a crossing.", ring: "in", tone: "glow", match: (e) => e.kind === "person" },
    { id: "rules", label: "Laws", line: "GAL-14 lives here. Outside law sits on the outer ring.", ring: "in", tone: "ink", match: RULES },
  ];
}

export function outsideSpheres(tenant: Tenant): Dept[] {
  return [
    {
      id: "exa-law",
      label: "Outside law",
      line: `Sample. Exa would pull the public rules around ${tenant.name}. Not wired.`,
      ring: "out",
      tone: "ink",
      match: () => false,
    },
    {
      id: "weather",
      label: "Tomorrow",
      line: "Sample. Tomorrow's weather lands here when a key exists.",
      ring: "out",
      tone: "teal",
      match: () => false,
    },
    {
      id: "news",
      label: "News",
      line: "Sample. What landed, and whether to pivot. Not a live feed.",
      ring: "out",
      tone: "glow",
      match: () => false,
    },
  ];
}

export interface WorkItem {
  id: string;
  title: string;
  detail: string;
  entityId: string | null;
  assigneeIds: string[];
  status: "open" | "done";
}

export const SEED_TASKS: Record<string, WorkItem[]> = {
  aeroplate: [
    {
      id: "ap-task-cross",
      title: "Release one crossing for T-14",
      detail: "Gust is the hold. SOP GAL-14 allows one crossing under 30. Gate E14 still thinks the meals were never built.",
      entityId: "ap-t14",
      assigneeIds: ["ap-mara"],
      status: "open",
    },
    {
      id: "ap-task-gate",
      title: "Tell E14 the specials are on the truck",
      detail: "Eleven specials left the commissary. Core 168 is already aboard. Do not rebuild the load.",
      entityId: "ap-1844",
      assigneeIds: ["ap-andre", "ap-mara"],
      status: "open",
    },
  ],
  harborline: [
    {
      id: "hb-task-monday",
      title: "Tell AeroFab Monday is not covered",
      detail: "Chris and Deon no-showed. Do not promise a Monday start.",
      entityId: "hb-chris",
      assigneeIds: ["hb-helen"],
      status: "open",
    },
    {
      id: "hb-task-cert",
      title: "Read Imani's welding cert",
      detail: "Unread for six days. She can start Friday, about twenty-two minutes from the plant.",
      entityId: "hb-imani",
      assigneeIds: ["hb-helen", "hb-marcus"],
      status: "open",
    },
  ],
  ridgeline: [
    {
      id: "rg-task-stop",
      title: "Park crane C2",
      detail: "Slewing at 22 gusting 28. SOP CR-2 parks at 20 sustained or 25 gust. Luis has not called the stop.",
      entityId: "rg-crane",
      assigneeIds: ["rg-luis"],
      status: "open",
    },
    {
      id: "rg-task-pour",
      title: "Hold the Norcross pour",
      detail: "CT-19 is 12 minutes out. Wind at the slab is 9 kt. Do not pull the truck to Sandy Springs.",
      entityId: "rg-ct19",
      assigneeIds: ["rg-asha"],
      status: "open",
    },
  ],
};

export function assignable(tenant: Tenant): Entity[] {
  return tenant.entities.filter(
    (entity) => entity.kind === "person" || entity.kind === "crew" || entity.kind === "candidate",
  );
}

const aeroplate: Tenant = {
  id: "aeroplate",
  name: "AeroPlate",
  trade: "Inflight catering",
  pitch: "A commissary, a ramp, and every meal that still has to reach an aircraft.",
  layout: "Flights are the only things that move. Trucks, gates, and people stay where the last signal put them.",
  brief:
    "The kitchen did not miss DL1844. Eleven specials — six gluten-free, three kosher, two child — left the commissary on truck T-14 thirty-four minutes ago. The truck is wind-held on the south ramp. KATL is 16 gusting 25; SOP GAL-14 freezes ramp movement above a 20 kt gust and lets Mara Chen release a single crossing under 30. She has not. Gate E14 thinks the meals were never built. The core 168 are already on the aircraft. The reefer is at 3.1°C. The 41-minute delay is not the constraint. The hold is.",
  camera: { center: [-84.43, 33.64], zoom: 12.3, pitch: 58, bearing: -28 },
  entities: [
    {
      id: "ap-org",
      kind: "org",
      layer: "sites",
      name: "AeroPlate",
      short: "AeroPlate",
      summary: "Inflight catering operation based at the ATL commissary.",
      status: "watch",
      story: true,
      map: false,
      lng: -84.444,
      lat: 33.634,
      gx: 160,
      gy: 40,
      meta: [{ label: "Hub", value: "ATL" }],
    },
    {
      id: "ap-comm",
      kind: "site",
      layer: "sites",
      name: "ATL commissary",
      short: "Commissary",
      summary: "Kitchen and dock. The DL1844 specials already left this door.",
      status: "ok",
      story: true,
      map: true,
      lng: -84.45,
      lat: 33.632,
      gx: 160,
      gy: 140,
      meta: [
        { label: "Role", value: "Kitchen" },
        { label: "Scanner", value: "Departed 34 min ago" },
      ],
    },
    {
      id: "ap-ramp",
      kind: "site",
      layer: "sites",
      name: "South ramp",
      short: "South ramp",
      summary:
        "South ramp frozen for movement. A single crossing is releasable by the station lead under 30 kt.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.421,
      lat: 33.636,
      gx: 46,
      gy: 160,
      meta: [
        { label: "State", value: "Frozen" },
        { label: "Release", value: "Station lead, under 30 kt" },
      ],
    },
    {
      id: "ap-yard",
      kind: "site",
      layer: "sites",
      name: "Truck yard",
      short: "Yard",
      summary: "College Park yard. Not in the DL1844 break.",
      status: "ok",
      story: false,
      map: true,
      lng: -84.462,
      lat: 33.653,
      gx: 46,
      gy: 430,
      meta: [{ label: "Role", value: "Staging" }],
    },
    {
      id: "ap-t14",
      kind: "asset",
      layer: "hardware",
      name: "Truck T-14",
      short: "T-14",
      summary:
        "Loaded with the DL1844 specials. Held on the south ramp. Reefer holding 3.1°C.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.426,
      lat: 33.633,
      gx: 46,
      gy: 250,
      meta: [
        { label: "Load", value: "11 specials" },
        { label: "Hold", value: "South ramp" },
        { label: "Reefer", value: "3.1°C" },
      ],
    },
    {
      id: "ap-probe",
      kind: "hardware",
      layer: "hardware",
      name: "Reefer probe",
      short: "Probe",
      summary: "On T-14. Product temp 3.1°C. Food safety is not the break.",
      status: "ok",
      story: true,
      map: true,
      lng: -84.428,
      lat: 33.631,
      gx: 46,
      gy: 340,
      meta: [
        { label: "Temp", value: "3.1°C" },
        { label: "Mounted", value: "T-14" },
      ],
    },
    {
      id: "ap-scan",
      kind: "hardware",
      layer: "hardware",
      name: "Dock scanner",
      short: "Scanner",
      summary: "Commissary door. Last read: specials carts departed 34 minutes ago.",
      status: "ok",
      story: false,
      map: true,
      lng: -84.447,
      lat: 33.63,
      gx: 160,
      gy: 430,
      meta: [{ label: "Last read", value: "34 min ago" }],
    },
    {
      id: "ap-1844",
      kind: "flight",
      layer: "movement",
      name: "DL1844",
      short: "DL1844",
      summary:
        "Gate E14, ATL to Denver. ETD slipped 41 minutes. Still at the gate. Core meals are aboard; specials are not.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.435,
      lat: 33.641,
      gx: 274,
      gy: 70,
      dest: [-104.673, 39.862],
      airborne: false,
      meta: [
        { label: "Route", value: "ATL → DEN" },
        { label: "Gate", value: "E14" },
        { label: "ETD slip", value: "41 min" },
        { label: "Airborne", value: "No" },
      ],
    },
    {
      id: "ap-892",
      kind: "flight",
      layer: "movement",
      name: "DL892",
      short: "DL892",
      summary: "ATL to London. Core load staged. Not in the break.",
      status: "ok",
      story: false,
      map: true,
      lng: -84.44,
      lat: 33.648,
      gx: 274,
      gy: 390,
      dest: [-0.454, 51.47],
      airborne: true,
      progress: 0.18,
      meta: [
        { label: "Route", value: "ATL → LHR" },
        { label: "State", value: "Airborne" },
      ],
    },
    {
      id: "ap-441",
      kind: "flight",
      layer: "movement",
      name: "UA441",
      short: "UA441",
      summary: "ATL to Chicago, number two for the north hold. Not the catering break.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.418,
      lat: 33.649,
      gx: 274,
      gy: 270,
      dest: [-87.905, 41.978],
      airborne: false,
      meta: [
        { label: "Route", value: "ATL → ORD" },
        { label: "State", value: "North hold" },
      ],
    },
    {
      id: "ap-2104",
      kind: "flight",
      layer: "movement",
      name: "WN2104",
      short: "WN2104",
      summary: "ATL to Orlando. Load closed. Not in the break.",
      status: "ok",
      story: false,
      map: true,
      lng: -84.41,
      lat: 33.628,
      gx: 274,
      gy: 470,
      dest: [-81.308, 28.431],
      airborne: true,
      progress: 0.36,
      meta: [
        { label: "Route", value: "ATL → MCO" },
        { label: "State", value: "Airborne" },
      ],
    },
    {
      id: "ap-load",
      kind: "load",
      layer: "work",
      name: "Load 1844",
      short: "Load",
      summary:
        "11 specials (GF 6, KS 3, child 2) sealed at 18:14 and rolled. Core 168 already on the aircraft.",
      status: "alert",
      story: true,
      map: false,
      lng: -84.426,
      lat: 33.633,
      gx: 274,
      gy: 170,
      meta: [
        { label: "Specials", value: "11 — GF 6, KS 3, child 2" },
        { label: "Core", value: "168 already aboard" },
        { label: "Sealed", value: "18:14" },
      ],
    },
    {
      id: "ap-wind",
      kind: "signal",
      layer: "wind",
      name: "KATL wind",
      short: "KATL 16G25",
      summary: "KATL 180 at 16 kt, gust 25. Above the 20 kt gust freeze in GAL-14.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.408,
      lat: 33.655,
      gx: 46,
      gy: 70,
      windFrom: 180,
      meta: [
        { label: "Sustained", value: "16 kt" },
        { label: "Gust", value: "25 kt" },
        { label: "From", value: "180°" },
        { label: "Freeze", value: "Above 20 kt gust" },
      ],
    },
    {
      id: "ap-mara",
      kind: "person",
      layer: "people",
      name: "Mara Chen",
      short: "Mara Chen",
      summary: "Station lead. Holds the single-crossing release. Has not issued it.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.438,
      lat: 33.639,
      gx: 160,
      gy: 240,
      meta: [{ label: "Role", value: "Station lead" }],
    },
    {
      id: "ap-andre",
      kind: "person",
      layer: "people",
      name: "Andre Wells",
      short: "Andre",
      summary: "Yard dispatcher. Not on the south ramp hold.",
      status: "ok",
      story: false,
      map: true,
      lng: -84.458,
      lat: 33.65,
      gx: 160,
      gy: 500,
      meta: [{ label: "Role", value: "Yard dispatch" }],
    },
    {
      id: "ap-sop",
      kind: "document",
      layer: "work",
      name: "SOP GAL-14",
      short: "GAL-14",
      summary:
        "Ramp holds above 20 kt gust. One truck may cross under 30 kt on a station-lead release. This is not a kitchen cutoff.",
      status: "watch",
      story: true,
      map: false,
      lng: -84.444,
      lat: 33.634,
      gx: 160,
      gy: 340,
      meta: [
        { label: "Freeze", value: "Gust above 20 kt" },
        { label: "Exception", value: "One truck under 30 kt" },
      ],
    },
  ],
  relations: [
    { from: "ap-org", to: "ap-comm", label: "operates" },
    { from: "ap-org", to: "ap-ramp", label: "operates" },
    { from: "ap-org", to: "ap-yard", label: "operates" },
    { from: "ap-comm", to: "ap-load", label: "staged" },
    { from: "ap-load", to: "ap-t14", label: "aboard" },
    { from: "ap-t14", to: "ap-1844", label: "assigned" },
    { from: "ap-ramp", to: "ap-t14", label: "holds" },
    { from: "ap-wind", to: "ap-ramp", label: "binds" },
    { from: "ap-probe", to: "ap-t14", label: "mounted" },
    { from: "ap-scan", to: "ap-comm", label: "watches" },
    { from: "ap-mara", to: "ap-ramp", label: "leads" },
    { from: "ap-andre", to: "ap-yard", label: "dispatches" },
    { from: "ap-sop", to: "ap-ramp", label: "limits" },
    { from: "ap-1844", to: "ap-load", label: "served by" },
    { from: "ap-wind", to: "ap-441", label: "delays" },
    { from: "ap-comm", to: "ap-892", label: "staged" },
    { from: "ap-org", to: "ap-mara", label: "employs" },
  ],
  feed: [
    {
      id: "f1",
      source: "METAR",
      title: "KATL 18016G25KT",
      detail: "Gust 25 is over the GAL-14 freeze of 20. Under the 30 kt single-crossing allowance.",
      entityId: "ap-wind",
    },
    {
      id: "f2",
      source: "Flight feed",
      title: "DL1844 ETD +41 · E14",
      detail: "Still at the gate. Core load closed. Specials not scanned at the aircraft.",
      entityId: "ap-1844",
    },
    {
      id: "f3",
      source: "Reefer probe",
      title: "T-14 holding 3.1°C",
      detail: "Product temperature in band. The hold is movement, not food safety.",
      entityId: "ap-probe",
    },
    {
      id: "f4",
      source: "Dock scanner",
      title: "Carts left the commissary",
      detail: "Specials carts cleared the dock 34 minutes ago.",
      entityId: "ap-scan",
    },
  ],
  vault: [
    {
      id: "v1",
      kind: "email",
      title: "Delta station · gate E14",
      excerpt:
        "E14 is asking where the 11 specials are. They think the kitchen missed the build. We have not answered.",
      entityId: "ap-1844",
    },
    {
      id: "v2",
      kind: "sop",
      title: "SOP GAL-14 · ramp freeze",
      excerpt:
        "Ramp movement holds when gusts exceed 20 kt. The station lead may release one crossing while gusts remain under 30 kt. This rule is not a kitchen cutoff.",
      entityId: "ap-sop",
    },
    {
      id: "v3",
      kind: "file",
      title: "T-14 cart manifest",
      excerpt:
        "Sealed 18:14. 11 specials: gluten-free 6, kosher 3, child 2. Core 168 already boarded at E14.",
      entityId: "ap-load",
    },
    {
      id: "v4",
      kind: "scan",
      title: "Dock scan log",
      excerpt: "Door scanner: specials carts departed the commissary. No second scan at E14.",
      entityId: "ap-scan",
    },
  ],
  prompts: [
    "What's the actual problem on DL1844?",
    "Does the kitchen still owe those specials?",
    "What has to be true before T-14 can cross?",
  ],
  presets: [
    {
      id: "crossing-note",
      title: "Arm the gate note",
      trigger: "DL1844 is at E14 and the specials are not scanned on the aircraft.",
      conditions: [
        "Load 1844 is aboard T-14",
        "KATL gust is over 20 and under 30",
        "Reefer probe is in band",
      ],
      action: "Send the station note to Delta gate E14. Do not attach the manifest PDF.",
      reads: ["ap-1844", "ap-load", "ap-t14", "ap-wind", "ap-probe", "ap-sop"],
      note: "To: Delta station, gate E14\nFrom: Mara Chen, AeroPlate\n\nThe 11 specials for DL1844 are not missing. They are sealed on truck T-14, held at the south ramp, reefer 3.1°C. KATL gusts are 25, over the GAL-14 freeze at 20. We cross on a single-truck release the moment gusts drop under 20, or sooner if you want the station lead to use the under-30 allowance. Core 168 is already on the aircraft.",
      keeps: "The manifest file stays in the AeroPlate vault. The note carries counts, not the file.",
    },
    {
      id: "gust-watch",
      title: "Watch gusts under 20",
      trigger: "KATL gust falls to 20 kt or below while T-14 is still held.",
      conditions: ["T-14 assigned to DL1844", "Specials not scanned at E14", "Mara Chen on shift"],
      action: "Page Mara to issue the single-truck release. No model call in the loop.",
      reads: ["ap-wind", "ap-t14", "ap-mara", "ap-ramp"],
      note: "Page Mara Chen: KATL gust is back under 20. T-14 can cross to E14. Specials are already on the truck.",
      keeps: "The page is a graph trigger. Wind samples are signals, not a prompt.",
    },
  ],
};

const harborline: Tenant = {
  id: "harborline",
  name: "Harborline",
  trade: "Recruiting",
  pitch: "A desk that places people across metro Atlanta, and has to know who can actually start.",
  layout: "No flights, and nobody walks the map. You see client sites and where each candidate sits.",
  brief:
    "AeroFab in Marietta needs two welders at 05:00 Monday. Chris Salas and Deon Park were the confirmations. Both no-showed. The bench does not have a Monday body. Imani Cole in Dunwoody can start Friday, about twenty-two minutes from the plant, and her welding cert has been sitting unread in the vault for six days. Helen can make Friday true today. She cannot honestly tell AeroFab that Monday is covered. The SLA in the vault bills a missed start.",
  camera: { center: [-84.42, 33.91], zoom: 10.6, pitch: 48, bearing: 16 },
  entities: [
    {
      id: "hb-org",
      kind: "org",
      layer: "sites",
      name: "Harborline",
      short: "Harborline",
      summary: "Recruiting desk. Placements across metro Atlanta. This vault is not AeroPlate's.",
      status: "watch",
      story: true,
      map: false,
      lng: -84.372,
      lat: 33.848,
      gx: 160,
      gy: 40,
      meta: [{ label: "Desk", value: "Buckhead" }],
    },
    {
      id: "hb-office",
      kind: "site",
      layer: "sites",
      name: "Buckhead desk",
      short: "Desk",
      summary: "Where Helen reviews certs and makes the client call.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.372,
      lat: 33.848,
      gx: 160,
      gy: 250,
      meta: [{ label: "Role", value: "Office" }],
    },
    {
      id: "hb-marietta",
      kind: "site",
      layer: "sites",
      name: "AeroFab Marietta",
      short: "AeroFab",
      summary: "Client site. Monday 05:00 start for two welders. Nobody confirmed is coming.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.549,
      lat: 33.952,
      gx: 46,
      gy: 80,
      meta: [
        { label: "Start", value: "Monday 05:00" },
        { label: "Need", value: "2 welders" },
      ],
    },
    {
      id: "hb-norcross",
      kind: "site",
      layer: "sites",
      name: "Cold Store Norcross",
      short: "Norcross",
      summary: "Picker req still open. Not the Monday break.",
      status: "watch",
      story: false,
      map: true,
      lng: -84.211,
      lat: 33.961,
      gx: 274,
      gy: 300,
      meta: [{ label: "Req", value: "R-452 pickers" }],
    },
    {
      id: "hb-r441",
      kind: "requisition",
      layer: "work",
      name: "Req R-441",
      short: "R-441",
      summary: "AeroFab Marietta. 2 welders. Monday 05:00. Confirmed starters now: 0 of 2.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.536,
      lat: 33.944,
      gx: 274,
      gy: 80,
      meta: [
        { label: "Role", value: "Welder" },
        { label: "Count", value: "0 of 2" },
        { label: "Start", value: "Monday 05:00" },
      ],
    },
    {
      id: "hb-imani",
      kind: "candidate",
      layer: "people",
      name: "Imani Cole",
      short: "Imani",
      summary:
        "Dunwoody. Welding cert on file, unread six days. Can start Friday. About 22 minutes from AeroFab. Not a Monday start.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.332,
      lat: 33.948,
      gx: 274,
      gy: 180,
      meta: [
        { label: "Ready", value: "Friday" },
        { label: "Drive", value: "22 min to AeroFab" },
        { label: "Cert", value: "Unread 6 days" },
      ],
    },
    {
      id: "hb-chris",
      kind: "candidate",
      layer: "people",
      name: "Chris Salas",
      short: "Chris",
      summary: "Confirmed for R-441 Monday 05:00. No-show. Last location Smyrna.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.498,
      lat: 33.882,
      gx: 46,
      gy: 280,
      meta: [
        { label: "Was", value: "Monday confirm" },
        { label: "State", value: "No-show" },
      ],
    },
    {
      id: "hb-deon",
      kind: "candidate",
      layer: "people",
      name: "Deon Park",
      short: "Deon",
      summary: "Second confirmation for R-441. No-show.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.572,
      lat: 33.869,
      gx: 46,
      gy: 370,
      meta: [
        { label: "Was", value: "Monday confirm" },
        { label: "State", value: "No-show" },
      ],
    },
    {
      id: "hb-helen",
      kind: "person",
      layer: "people",
      name: "Helen Cho",
      short: "Helen",
      summary: "Desk lead. Owns the client call and the cert review.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.366,
      lat: 33.842,
      gx: 160,
      gy: 150,
      meta: [{ label: "Role", value: "Desk lead" }],
    },
    {
      id: "hb-marcus",
      kind: "person",
      layer: "people",
      name: "Marcus Bell",
      short: "Marcus",
      summary: "On-site coordinator at AeroFab. Waiting on bodies that are not coming.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.555,
      lat: 33.958,
      gx: 46,
      gy: 180,
      meta: [{ label: "Role", value: "On-site" }],
    },
    {
      id: "hb-cert",
      kind: "document",
      layer: "work",
      name: "Imani cert",
      short: "Cert",
      summary: "Imani Cole welding cert. Uploaded six days ago. Status unread.",
      status: "watch",
      story: true,
      map: false,
      lng: -84.372,
      lat: 33.848,
      gx: 160,
      gy: 350,
      meta: [
        { label: "Age", value: "6 days" },
        { label: "Status", value: "Unread" },
      ],
    },
    {
      id: "hb-sla",
      kind: "document",
      layer: "work",
      name: "AeroFab SLA",
      short: "SLA",
      summary: "AeroFab bills a missed start. Monday is a miss unless two welders walk in. None can.",
      status: "alert",
      story: true,
      map: false,
      lng: -84.549,
      lat: 33.952,
      gx: 160,
      gy: 450,
      meta: [{ label: "Clause", value: "Missed start is billable" }],
    },
  ],
  relations: [
    { from: "hb-org", to: "hb-office", label: "operates" },
    { from: "hb-r441", to: "hb-marietta", label: "fills at" },
    { from: "hb-helen", to: "hb-r441", label: "owns" },
    { from: "hb-helen", to: "hb-cert", label: "must read" },
    { from: "hb-cert", to: "hb-imani", label: "qualifies" },
    { from: "hb-imani", to: "hb-marietta", label: "can reach" },
    { from: "hb-chris", to: "hb-r441", label: "no-showed" },
    { from: "hb-deon", to: "hb-r441", label: "no-showed" },
    { from: "hb-marcus", to: "hb-marietta", label: "covers" },
    { from: "hb-sla", to: "hb-r441", label: "bills" },
    { from: "hb-org", to: "hb-helen", label: "employs" },
  ],
  feed: [
    {
      id: "h1",
      source: "Client mail",
      title: "AeroFab wants Monday locked",
      detail: "Scheduling asked for two names at the gate by Sunday night.",
      entityId: "hb-marietta",
    },
    {
      id: "h2",
      source: "Start log",
      title: "R-441 confirmations broke",
      detail: "Chris Salas and Deon Park both no-showed the Monday start.",
      entityId: "hb-r441",
    },
    {
      id: "h3",
      source: "Vault",
      title: "Cert unread six days",
      detail: "Imani Cole's welding cert is in the vault. Nobody opened it.",
      entityId: "hb-cert",
    },
  ],
  vault: [
    {
      id: "hv1",
      kind: "file",
      title: "Imani Cole · welding cert",
      excerpt: "Uploaded six days ago. Marked unread. Friday availability noted on the same record.",
      entityId: "hb-cert",
    },
    {
      id: "hv2",
      kind: "email",
      title: "AeroFab scheduling",
      excerpt:
        "We need two welders at 05:00 Monday or the line does not start. Please confirm names tonight.",
      entityId: "hb-r441",
    },
    {
      id: "hv3",
      kind: "sop",
      title: "AeroFab SLA excerpt",
      excerpt: "A confirmed start that does not arrive is billable to the desk. Do not reconfirm a no-show.",
      entityId: "hb-sla",
    },
    {
      id: "hv4",
      kind: "scan",
      title: "No-show texts",
      excerpt: "Chris: no reply. Deon: 'can't make Monday.' Neither message was logged against R-441 until this morning.",
      entityId: "hb-chris",
    },
  ],
  prompts: [
    "Can we cover the Marietta weld start?",
    "Who is actually available, and what's blocking them?",
    "What should Helen tell AeroFab today?",
  ],
  presets: [
    {
      id: "client-truth",
      title: "Arm the honest client note",
      trigger: "R-441 confirmed count is below the need, and the start is Monday.",
      conditions: ["Chris Salas no-show", "Deon Park no-show", "No other Monday welder in the vault"],
      action: "Send AeroFab the Monday gap and the Friday name. Do not attach the cert.",
      reads: ["hb-r441", "hb-chris", "hb-deon", "hb-imani", "hb-cert", "hb-sla"],
      note: "To: AeroFab scheduling\nFrom: Helen Cho, Harborline\n\nMonday 05:00 for R-441 cannot be covered from the bench. Chris Salas and Deon Park no-showed. Imani Cole can start Friday if her cert, unread for six days, clears today. We will not mark Monday confirmed.",
      keeps: "The cert file stays in the Harborline vault. AeroFab gets the availability, not the document.",
    },
    {
      id: "cert-nudge",
      title: "Nudge the unread cert",
      trigger: "A candidate is the only Friday path and their cert is unread.",
      conditions: ["Imani Cole available Friday", "Cert age at least 1 day", "R-441 still open"],
      action: "Assign the cert to Helen. No cross-tenant search.",
      reads: ["hb-cert", "hb-helen", "hb-imani"],
      note: "Helen: open Imani Cole's welding cert before the AeroFab call. It has been unread for six days. Friday depends on it. Monday does not.",
      keeps: "The nudge points at a vault id. It does not paste the cert into a model.",
    },
  ],
};

const ridgeline: Tenant = {
  id: "ridgeline",
  name: "Ridgeline",
  trade: "Construction",
  pitch: "A small crew running north-Atlanta sites, with the crane's own wind instrument in the graph.",
  layout: "Crews are a headcount at the site, not people walking around. Equipment stays put until a task moves it.",
  brief:
    "Crane C2 at the Sandy Springs mid-rise is still slewing. The anemometer on the crane — the hardware, not a forecast — reads 22 sustained, gust 28. SOP CR-2 says park it at 20 sustained or 25 gust. Both lines are crossed. Luis Ortega is on site and has not called the stop. Norcross is a different weather picture: 9 knots, pump ready, truck CT-19 twelve minutes out with a forty-minute pour window. Do not cancel the pour. Do stop the crane.",
  camera: { center: [-84.32, 33.93], zoom: 11, pitch: 54, bearing: -14 },
  entities: [
    {
      id: "rg-org",
      kind: "org",
      layer: "sites",
      name: "Ridgeline",
      short: "Ridgeline",
      summary: "Small general contractor. North Atlanta sites. Separate vault from the desk and the kitchen.",
      status: "alert",
      story: true,
      map: false,
      lng: -84.292,
      lat: 33.892,
      gx: 160,
      gy: 36,
      meta: [{ label: "Shop", value: "Chamblee" }],
    },
    {
      id: "rg-ss",
      kind: "site",
      layer: "sites",
      name: "Sandy Springs mid-rise",
      short: "Mid-rise",
      summary: "Crane C2 is still slewing on this site. It should be parked.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.348,
      lat: 33.926,
      gx: 160,
      gy: 140,
      meta: [{ label: "Crane", value: "C2 slewing" }],
    },
    {
      id: "rg-nor",
      kind: "site",
      layer: "sites",
      name: "Norcross slab",
      short: "Slab",
      summary: "Pour is up. Wind here is not the crane's wind.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.198,
      lat: 33.97,
      gx: 274,
      gy: 170,
      meta: [{ label: "Window", value: "40 min once the truck arrives" }],
    },
    {
      id: "rg-shop",
      kind: "site",
      layer: "sites",
      name: "Chamblee shop",
      short: "Shop",
      summary: "Where CT-19 ticketed out for the Norcross pour.",
      status: "ok",
      story: true,
      map: true,
      lng: -84.292,
      lat: 33.892,
      gx: 160,
      gy: 360,
      meta: [{ label: "Role", value: "Yard" }],
    },
    {
      id: "rg-crane",
      kind: "asset",
      layer: "hardware",
      name: "Crane C2",
      short: "Crane C2",
      summary: "Sandy Springs mid-rise. Status: slewing. Should be parked.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.352,
      lat: 33.929,
      gx: 46,
      gy: 250,
      meta: [
        { label: "State", value: "Slewing" },
        { label: "Should be", value: "Parked" },
      ],
    },
    {
      id: "rg-anem",
      kind: "hardware",
      layer: "hardware",
      name: "Crane anemometer",
      short: "Anemometer",
      summary: "Mounted on C2. Live read 22 sustained, gust 28.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.345,
      lat: 33.923,
      gx: 46,
      gy: 160,
      windFrom: 220,
      meta: [
        { label: "Sustained", value: "22 kt" },
        { label: "Gust", value: "28 kt" },
        { label: "Mounted", value: "Crane C2" },
      ],
    },
    {
      id: "rg-ct19",
      kind: "asset",
      layer: "movement",
      name: "Truck CT-19",
      short: "CT-19",
      summary: "Ticketed for the Norcross slab. 12 minutes out. Pour window is 40 minutes once it arrives.",
      status: "watch",
      story: true,
      map: true,
      lng: -84.245,
      lat: 33.93,
      gx: 274,
      gy: 270,
      meta: [
        { label: "ETA", value: "12 min" },
        { label: "Window", value: "40 min" },
      ],
    },
    {
      id: "rg-wind-ss",
      kind: "signal",
      layer: "wind",
      name: "Mid-rise wind",
      short: "22G28",
      summary: "Same reading as the crane anemometer. 22 sustained, gust 28. Over both CR-2 lines.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.338,
      lat: 33.934,
      gx: 46,
      gy: 70,
      windFrom: 220,
      meta: [
        { label: "Sustained", value: "22 kt" },
        { label: "Gust", value: "28 kt" },
        { label: "Limit", value: "20 sustained or 25 gust" },
      ],
    },
    {
      id: "rg-wind-nor",
      kind: "signal",
      layer: "wind",
      name: "Norcross wind",
      short: "9 kt",
      summary: "9 kt. Under every limit we have.",
      status: "ok",
      story: true,
      map: true,
      lng: -84.19,
      lat: 33.978,
      gx: 274,
      gy: 70,
      windFrom: 140,
      meta: [{ label: "Sustained", value: "9 kt" }],
    },
    {
      id: "rg-luis",
      kind: "crew",
      layer: "people",
      name: "Luis Ortega",
      short: "Luis",
      summary: "Superintendent on the mid-rise. Last radio 11 minutes ago. Stop not called.",
      status: "alert",
      story: true,
      map: true,
      lng: -84.356,
      lat: 33.922,
      gx: 46,
      gy: 350,
      meta: [
        { label: "Radio", value: "11 min ago" },
        { label: "Stop", value: "Not called" },
      ],
    },
    {
      id: "rg-asha",
      kind: "crew",
      layer: "people",
      name: "Asha Grant",
      short: "Asha",
      summary: "Pour lead at Norcross. Ready. Not part of the crane break.",
      status: "ok",
      story: true,
      map: true,
      lng: -84.205,
      lat: 33.966,
      gx: 274,
      gy: 370,
      meta: [{ label: "Role", value: "Pour lead" }],
    },
    {
      id: "rg-sop",
      kind: "document",
      layer: "work",
      name: "SOP CR-2",
      short: "CR-2",
      summary: "Park the crane at 20 sustained or 25 gust. Both are limits, not suggestions.",
      status: "alert",
      story: true,
      map: false,
      lng: -84.348,
      lat: 33.926,
      gx: 160,
      gy: 250,
      meta: [
        { label: "Sustained", value: "Park at 20" },
        { label: "Gust", value: "Park at 25" },
      ],
    },
    {
      id: "rg-ticket",
      kind: "document",
      layer: "work",
      name: "Pour ticket",
      short: "Ticket",
      summary: "CT-19 ticketed for the Norcross slab. Window starts on arrival.",
      status: "watch",
      story: false,
      map: false,
      lng: -84.198,
      lat: 33.97,
      gx: 274,
      gy: 460,
      meta: [{ label: "Truck", value: "CT-19" }],
    },
  ],
  relations: [
    { from: "rg-org", to: "rg-ss", label: "runs" },
    { from: "rg-org", to: "rg-nor", label: "runs" },
    { from: "rg-org", to: "rg-shop", label: "runs" },
    { from: "rg-crane", to: "rg-ss", label: "stands on" },
    { from: "rg-anem", to: "rg-crane", label: "mounted" },
    { from: "rg-wind-ss", to: "rg-anem", label: "reads" },
    { from: "rg-sop", to: "rg-crane", label: "limits" },
    { from: "rg-luis", to: "rg-crane", label: "has not stopped" },
    { from: "rg-ct19", to: "rg-nor", label: "hauling to" },
    { from: "rg-asha", to: "rg-nor", label: "leads" },
    { from: "rg-wind-nor", to: "rg-nor", label: "clears" },
    { from: "rg-ticket", to: "rg-ct19", label: "tickets" },
    { from: "rg-shop", to: "rg-ct19", label: "dispatched" },
  ],
  feed: [
    {
      id: "r1",
      source: "Anemometer",
      title: "C2 22G28",
      detail: "Hardware on the crane, not a forecast. Over both CR-2 lines.",
      entityId: "rg-anem",
    },
    {
      id: "r2",
      source: "Radio",
      title: "Luis last check 11 min",
      detail: "Superintendent has not called the crane stop.",
      entityId: "rg-luis",
    },
    {
      id: "r3",
      source: "Truck GPS",
      title: "CT-19 twelve out",
      detail: "Ticketed. Norcross wind 9 kt. Pour window 40 minutes on arrival.",
      entityId: "rg-ct19",
    },
  ],
  vault: [
    {
      id: "rv1",
      kind: "sop",
      title: "SOP CR-2 · crane wind",
      excerpt: "Stop slewing at 20 kt sustained or 25 kt gust, whichever comes first. Park. Then call it in.",
      entityId: "rg-sop",
    },
    {
      id: "rv2",
      kind: "file",
      title: "CT-19 pour ticket",
      excerpt: "Norcross slab. Window is forty minutes from arrival. Do not hold this truck for the mid-rise.",
      entityId: "rg-ticket",
    },
    {
      id: "rv3",
      kind: "scan",
      title: "Anemometer log",
      excerpt: "Last three samples on C2: 21G26, 22G27, 22G28. The limit was crossed before the latest sample.",
      entityId: "rg-anem",
    },
    {
      id: "rv4",
      kind: "email",
      title: "Superintendent thread",
      excerpt: "No stop call from Luis. Last outbound from dispatch was a schedule note, not a wind call.",
      entityId: "rg-luis",
    },
  ],
  prompts: [
    "Should the Sandy Springs crane still be turning?",
    "Does the Norcross pour need to stop too?",
    "What do we send Luis right now?",
  ],
  presets: [
    {
      id: "crane-stop",
      title: "Call the crane stop",
      trigger: "Anemometer on C2 crosses 20 sustained or 25 gust while the crane is slewing.",
      conditions: ["C2 state is slewing", "Either CR-2 line is crossed", "Luis is the superintendent on site"],
      action: "Send Luis the stop. Do not cancel the Norcross pour in the same note.",
      reads: ["rg-crane", "rg-anem", "rg-sop", "rg-luis", "rg-wind-nor", "rg-ct19"],
      note: "To: Luis Ortega\nFrom: Ridgeline dispatch\n\nPark crane C2. The anemometer on the crane reads 22 sustained, gust 28. SOP CR-2 parks at 20 sustained or 25 gust. This is a stop, not a watch. Norcross pour stays up — wind there is 9 kt and CT-19 is 12 minutes out.",
      keeps: "The anemometer log stays in the Ridgeline vault. Luis gets the reading and the rule, not the file.",
    },
    {
      id: "pour-watch",
      title: "Keep the pour window",
      trigger: "CT-19 ETA is inside 20 minutes and Norcross wind is under the pour limit.",
      conditions: ["Norcross wind under 15", "Ticket is open", "Crane stop is a different site"],
      action: "Text Asha the ETA. Do not pull the truck to Sandy Springs.",
      reads: ["rg-ct19", "rg-asha", "rg-nor", "rg-wind-nor"],
      note: "Asha: CT-19 is 12 minutes out. Wind at the slab is 9 kt. Window is 40 minutes from arrival. The crane stop is not this pour.",
      keeps: "Two sites, two triggers. The crane rule cannot fire the pour cancellation.",
    },
  ],
};

export const tenants: Tenant[] = [aeroplate, harborline, ridgeline];

export function getTenant(id: string): Tenant {
  return tenants.find((t) => t.id === id) ?? aeroplate;
}

export function statusLabel(status: Status): string {
  if (status === "alert") return "Issue";
  if (status === "watch") return "Watch";
  return "Clear";
}

export function corpusCount(tenant: Tenant): number {
  return tenant.entities.length + tenant.relations.length + tenant.vault.length + tenant.feed.length;
}

const STOP = new Set([
  "the",
  "a",
  "an",
  "what",
  "with",
  "this",
  "that",
  "for",
  "and",
  "how",
  "should",
  "who",
  "which",
  "when",
  "from",
  "into",
  "about",
  "your",
  "our",
  "can",
  "does",
  "not",
  "still",
  "those",
  "them",
  "tell",
  "today",
  "right",
  "now",
]);

export function tokens(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
}

export interface PacketNode {
  id: string;
  name: string;
  kind: Kind;
  status: Status;
  summary: string;
  meta: Meta[];
}

export interface Packet {
  entities: PacketNode[];
  relations: { from: string; to: string; label: string }[];
  vault: { title: string; excerpt: string }[];
  feed: { source: string; title: string; detail: string }[];
  corpus: number;
  packedChars: number;
}

function nodeOf(entity: Entity): PacketNode {
  return {
    id: entity.id,
    name: entity.name,
    kind: entity.kind,
    status: entity.status,
    summary: entity.summary,
    meta: entity.meta,
  };
}

export function packetText(tenant: Tenant, packet: Packet, question: string): string {
  const names = new Map(tenant.entities.map((entity) => [entity.id, entity.name]));
  const entities = packet.entities
    .map((entity) => {
      const meta = entity.meta.map((item) => `${item.label}=${item.value}`).join("; ");
      return `- ${entity.name} [${entity.kind}, ${entity.status}] ${entity.summary}${meta ? ` (${meta})` : ""}`;
    })
    .join("\n");
  const relations = packet.relations
    .map((rel) => `- ${names.get(rel.from) ?? rel.from} — ${rel.label} — ${names.get(rel.to) ?? rel.to}`)
    .join("\n");
  const vault = packet.vault.map((doc) => `- ${doc.title}: ${doc.excerpt}`).join("\n");
  const feed = packet.feed.map((item) => `- ${item.source}: ${item.title}. ${item.detail}`).join("\n");
  return [
    `Company: ${tenant.name} (${tenant.trade})`,
    `Question: ${question}`,
    "ENTITIES",
    entities || "- none",
    "RELATIONS",
    relations || "- none",
    "VAULT EXCERPTS",
    vault || "- none",
    "LIVE SIGNALS",
    feed || "- none",
  ].join("\n");
}

export function retrieve(tenant: Tenant, question: string): Packet {
  const words = tokens(question);
  const problemish = /problem|wrong|break|issue|slip|hold|miss|going on|actual|cover|should/.test(
    question.toLowerCase(),
  );
  const scored = tenant.entities.map((entity) => {
    const hay = tokens(
      [entity.name, entity.short, entity.summary, entity.kind, ...entity.meta.flatMap((m) => [m.label, m.value])].join(
        " ",
      ),
    );
    let score = 0;
    for (const word of words) {
      if (entity.name.toLowerCase().replace(/[^a-z0-9]/g, "").includes(word)) score += 4;
      if (hay.includes(word)) score += 2;
    }
    if (entity.status === "alert" && (problemish || words.length === 0)) score += 3;
    if (entity.status === "watch" && problemish) score += 1;
    return { entity, score };
  });
  let picked = scored.filter((row) => row.score > 0).sort((a, b) => b.score - a.score);
  if (problemish || picked.length < 2) {
    for (const row of scored) {
      if (row.entity.status !== "ok" && !picked.some((item) => item.entity.id === row.entity.id)) {
        picked.push(row);
      }
    }
  }
  const seeds = picked.slice(0, 8).map((row) => row.entity);
  const ids = new Set(seeds.map((entity) => entity.id));
  for (const relation of tenant.relations) {
    if (ids.size >= 10) break;
    if (ids.has(relation.from) || ids.has(relation.to)) {
      ids.add(relation.from);
      ids.add(relation.to);
    }
  }
  const entities = tenant.entities.filter((entity) => ids.has(entity.id)).slice(0, 10).map(nodeOf);
  const idset = new Set(entities.map((entity) => entity.id));
  const relations = tenant.relations
    .filter((relation) => idset.has(relation.from) && idset.has(relation.to))
    .slice(0, 14)
    .map((relation) => ({ from: relation.from, to: relation.to, label: relation.label }));
  const vault = tenant.vault
    .filter((doc) => idset.has(doc.entityId))
    .slice(0, 2)
    .map((doc) => ({ title: doc.title, excerpt: doc.excerpt }));
  const feed = tenant.feed
    .filter((item) => idset.has(item.entityId))
    .slice(0, 3)
    .map((item) => ({ source: item.source, title: item.title, detail: item.detail }));
  const draft: Packet = {
    entities,
    relations,
    vault,
    feed,
    corpus: corpusCount(tenant),
    packedChars: 0,
  };
  draft.packedChars = packetText(tenant, draft, question).length;
  return draft;
}

export function dispatchBrief(packet: Packet): string {
  const breaks = packet.entities.filter((entity) => entity.status !== "ok");
  const lines = (breaks.length ? breaks : packet.entities).map((entity) => `${entity.name}: ${entity.summary}`);
  const vault = packet.vault[0];
  return [lines.join(" "), vault ? `Vault — ${vault.title}: ${vault.excerpt}` : ""].filter(Boolean).join("\n\n");
}

export function egressFilter(tenant: Tenant, text: string): { text: string; filtered: boolean } {
  const own = new Set(
    [tenant.name, ...tenant.entities.map((entity) => entity.name)].map((name) => name.toLowerCase()),
  );
  const banned = tenants
    .filter((other) => other.id !== tenant.id)
    .flatMap((other) => [other.name, ...other.entities.map((entity) => entity.name)])
    .filter((name) => name.length > 4 && !own.has(name.toLowerCase()));
  let next = text;
  let filtered = false;
  for (const name of banned) {
    const pattern = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    if (pattern.test(next)) {
      filtered = true;
      next = next.replace(pattern, "[sealed]");
    }
  }
  return { text: next, filtered };
}

export function compileBuild(tenant: Tenant, raw: string): Spec {
  const words = tokens(raw);
  const scored = tenant.presets.map((preset) => {
    const hay = `${preset.title} ${preset.trigger} ${preset.action}`.toLowerCase();
    const score = words.reduce((sum, word) => sum + (hay.includes(word) ? 1 : 0), 0);
    return { preset, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (best && best.score > 0) return best.preset;
  const alerts = tenant.entities.filter((entity) => entity.status === "alert");
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
  return {
    id: `custom-${slug || "note"}`,
    title: raw.trim().slice(0, 80) || "Watch the open issues",
    trigger: alerts.length
      ? `Any of these stay open: ${alerts.map((entity) => entity.name).join(", ")}.`
      : "A node in this vault changes status.",
    conditions: alerts.slice(0, 3).map((entity) => entity.summary),
    action: "Notify the person one relation off the issue. Do not attach vault files.",
    reads: alerts.map((entity) => entity.id).slice(0, 6),
    note: alerts.map((entity) => `${entity.short}: ${entity.summary}`).join("\n"),
    keeps: "Compiled inside this vault. The model is not in the loop, and nothing here is readable by another company.",
  };
}

export function entityById(tenant: Tenant, id: string): Entity | undefined {
  return tenant.entities.find((entity) => entity.id === id);
}
