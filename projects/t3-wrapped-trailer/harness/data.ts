/**
 * Invented year for the showcase video. Nothing here comes from a real install: it feeds the real
 * Wrapped code the same shapes the live reads return, so every number on screen is computed by it.
 */
import * as DateTime from "effect/DateTime";

const YEAR = 2026;
const DAY = 86_400_000;
const LAST_DAY = Date.UTC(YEAR, 11, 6);

let seed = 20261207;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (low: number, high: number) => low + rand() * (high - low);
const pick = <T>(table: readonly (readonly [T, number])[]) => {
  let left = rand() * table.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [value, weight] of table) {
    left -= weight;
    if (left <= 0) return value;
  }
  return table[table.length - 1]![0];
};
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());

export const MACHINES = [
  { id: "mbp", label: "MacBook Pro" },
  { id: "devbox", label: "devbox" },
  { id: "rig", label: "Mac mini" },
  { id: "pi", label: "basement-pi" },
] as const;
type MachineId = (typeof MACHINES)[number]["id"];

// Names and the first four icons are the user's picks; the rest match their tech-satire tone.
// An icon is a lucide name, or `own:<key>` for a picture drawn by make-icons.py.
const PROJECT_TABLE: readonly (readonly [string, MachineId, number, string])[] = [
  ["Theo AI", "mbp", 0.228, "own:portrait"],
  ["dario-os", "devbox", 0.19, "own:dario"],
  ["jensens-huang-3d", "rig", 0.122, "own:flag"],
  ["gta-6-in-rust", "mbp", 0.1, "own:vi"],
  ["fable-6-experimental", "devbox", 0.088, "own:claude"],
  ["siri-but-smart", "mbp", 0.08, "mic"],
  ["tinder-for-agents", "devbox", 0.071, "flame"],
  ["space-datacenter", "mbp", 0.019, "satellite"],
  ["ram-mortgage", "mbp", 0.018, "memory-stick"],
  ["reverse-captcha", "pi", 0.018, "scan-face"],
  ["claude-inception", "pi", 0.016, "infinity"],
  ["gpu-smuggler", "devbox", 0.014, "package"],
  ["home-reactor", "mbp", 0.012, "atom"],
  ["zuck-metaverse-2", "pi", 0.011, "glasses"],
  ["agent-hr", "devbox", 0.008, "briefcase"],
];

export const PROJECTS = PROJECT_TABLE.map(([title, machine, , icon]) => ({
  id: title,
  environmentId: machine,
  title,
  workspaceRoot: `/src/${title}`,
  faviconPath: icon.startsWith("own:") ? icon.slice(4) : null,
  projectIcon: icon.startsWith("own:") ? null : { kind: "lucide", name: icon, color: "blue" },
  isScratch: false,
}));

const MUSE = "muse-wonder-1.0";

const AGENT: Record<string, string> = {
  "claude-opus-5-5": "claudeAgent",
  "claude-fable-5-2": "claudeAgent",
  "claude-haiku-5-5": "claudeAgent",
  "gpt-6.2-astra": "codex",
  "gemini-4-neon": "antigravity",
  "grok-4.7": "cursor",
  [MUSE]: "muse",
};

const PARENT_MODELS = [
  ["claude-opus-5-5", 0.42],
  ["claude-fable-5-2", 0.19],
  ["gpt-6.2-astra", 0.15],
  ["gemini-4-neon", 0.11],
  [MUSE, 0.09],
  ["grok-4.7", 0.04],
] as const;

const CHILD_MODELS: Record<string, readonly (readonly [string, number])[]> = {
  "claude-opus-5-5": [
    [MUSE, 0.43],
    ["gemini-4-neon", 0.27],
    ["claude-haiku-5-5", 0.19],
    ["gpt-6.2-astra", 0.06],
    ["claude-opus-5-5", 0.05],
  ],
  "gpt-6.2-astra": [
    ["gpt-6.2-astra", 0.96],
    ["claude-opus-5-5", 0.04],
  ],
  "claude-fable-5-2": [
    ["claude-fable-5-2", 0.68],
    ["claude-opus-5-5", 0.32],
  ],
  "gemini-4-neon": [
    ["gemini-4-neon", 0.9],
    [MUSE, 0.1],
  ],
  [MUSE]: [
    [MUSE, 0.82],
    ["claude-haiku-5-5", 0.18],
  ],
  "grok-4.7": [["grok-4.7", 1]],
};

const HOURS: readonly (readonly [number, number])[] = [
  7.6, 6.1, 3.7, 1.6, 0.8, 0.5, 0.9, 1.7, 3.1, 4.9, 6.2, 5.3, 3.4, 4.1, 5.5, 5.7, 4.8, 3.6, 3.1, 3.9,
  5.4, 6.7, 7.4, 9.9,
].map((weight, hour) => [hour, weight] as const);

// Dev work on these projects, short enough to show whole beside a meteor on the merge slide.
const TITLES = [
  "Cache the hot takes",
  "Add /opinions endpoint",
  "Super-like for subagents",
  "Swipe left on bad PRs",
  "Render leather jacket",
  "Export-compliant mode",
  "Borrow-check the cops",
  "Fearless carjacking",
  "Eval fable-6 nightly",
  "Teach Siri a follow-up",
  "Stop Siri web searching",
  "Boot with constitution",
  "Add passkey sign-in",
  "Fix reconnect conflict",
  "Retry the webhook",
  "Plug worker memory leak",
  "Fix flaky checkout test",
  "Speed up cold start",
  "Type the config file",
  "Upgrade to Node 26",
];

const iso = (date: Date) => DateTime.makeUnsafe(date.getTime());

interface Shell {
  [key: string]: unknown;
}

const history: Record<MachineId, Shell[]> = { mbp: [], devbox: [], rig: [], pi: [] };
const dayWeights: { day: string; weight: number }[] = [];

const dayCount = Math.round((LAST_DAY - Date.UTC(YEAR, 0, 1)) / DAY) + 1;
const indexOf = (month: number, day: number) =>
  Math.round((Date.UTC(YEAR, month - 1, day) - Date.UTC(YEAR, 0, 1)) / DAY);
const STREAK_FROM = indexOf(8, 17);
const STREAK_TO = indexOf(11, 12);
const PEAK = indexOf(10, 31);
const VACATION = [indexOf(7, 3), indexOf(7, 13)] as const;

let serial = 0;
let sinceRest = 0;
for (let index = 0; index < dayCount; index += 1) {
  const utc = new Date(Date.UTC(YEAR, 0, 1) + index * DAY);
  const month = utc.getUTCMonth();
  const date = utc.getUTCDate();
  const weekday = utc.getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  const inStreak = index >= STREAK_FROM && index <= STREAK_TO;
  const rest =
    !inStreak &&
    (index === STREAK_FROM - 1 ||
      index === STREAK_TO + 1 ||
      (index >= VACATION[0] && index <= VACATION[1]) ||
      sinceRest >= 31 ||
      rand() < (weekend ? (month < 3 ? 0.4 : 0.17) : month < 2 ? 0.1 : 0.025));
  if (rest) {
    sinceRest = 0;
    dayWeights.push({ day: utc.toISOString().slice(0, 10), weight: 0 });
    continue;
  }
  sinceRest += 1;
  const season = [4.2, 5.2, 6.6, 7.4, 8.6, 9.4, 8.0, 10.2, 12.2, 14.4, 13.4, 12.0][month]!;
  const rhythm = weekend ? 0.62 : [1, 0.94, 1.12, 1.18, 1.1, 0.96, 1][weekday]!;
  const crunch = rand() < 0.045 ? 1.9 : 1;
  const count =
    index === PEAK
      ? 52
      : Math.max(1, Math.round(season * rhythm * crunch * Math.exp(gauss() * 0.33)));
  let subagentsToday = 0;
  for (let n = 0; n < count; n += 1) {
    serial += 1;
    const project = pick(PROJECT_TABLE.map((row) => [row, row[2]] as const));
    const [projectTitle, machine] = project;
    const hour = pick(HOURS);
    const createdAt = new Date(YEAR, month, date, hour, Math.floor(rand() * 60));
    const model = pick(PARENT_MODELS);
    const id = `t${serial}`;
    const hasPr = rand() < [0.24, 0.28, 0.34, 0.36, 0.4, 0.41, 0.38, 0.42, 0.44, 0.47, 0.49, 0.46][month]!;
    const pullRequests: Shell[] = [];
    if (hasPr) {
      const roll = rand();
      const state = roll < 0.936 ? "merged" : roll < 0.972 ? "open" : "closed";
      const added = Math.max(3, Math.round(Math.exp(5.1 + gauss() * 1.5)));
      const removed = Math.max(1, Math.round(Math.exp(4.1 + gauss() * 1.7)));
      const wait = Math.exp(Math.log(0.29) + gauss() * 1.1);
      pullRequests.push({
        source: "agent",
        url: `https://example.invalid/${projectTitle}/pull/${serial}`,
        snapshot: {
          state,
          title: null,
          additions: Math.min(added, 18_000),
          deletions: Math.min(removed, 14_000),
          mergedAt:
            state === "merged"
              ? new Date(Math.min(createdAt.getTime() + wait * DAY, LAST_DAY)).toISOString()
              : null,
        },
      });
    }
    const sentRoll = rand();
    const sentFrom =
      machine === "devbox" && sentRoll < 0.24
        ? "mbp"
        : machine === "rig" && sentRoll < 0.15
          ? "mbp"
          : machine === "pi" && sentRoll < 0.2
            ? "devbox"
            : null;
    const shell: Shell = {
      id,
      projectId: projectTitle,
      title: TITLES[(serial * 7 + n) % TITLES.length],
      providerInstanceId: AGENT[model],
      modelSelection: { model },
      createdAt: iso(createdAt),
      updatedAt: iso(new Date(createdAt.getTime() + between(0.01, 0.4) * DAY)),
      itemCount: Math.round(Math.exp(5.9 + gauss() * 0.8)),
      creationSource: rand() < 0.14 ? "mobile" : "web",
      lineage: { rootThreadId: id, parentThreadId: null, relationshipToParent: null },
      delegatedFrom: sentFrom ? { environmentId: sentFrom } : undefined,
      handoff:
        machine === "mbp" && rand() < 0.03
          ? { state: "departed", environmentId: "devbox" }
          : undefined,
      pullRequests,
    };
    history[machine].push(shell);
    if (rand() < 0.73) {
      const children = pick([
        [1, 0.34],
        [2, 0.27],
        [3, 0.19],
        [4, 0.1],
        [5, 0.06],
        [8, 0.04],
      ]);
      for (let child = 0; child < children; child += 1) {
        const childModel = pick(CHILD_MODELS[model]!);
        subagentsToday += 1;
        history[machine].push({
          ...shell,
          id: `${id}-${child}`,
          providerInstanceId: AGENT[childModel],
          modelSelection: { model: childModel },
          itemCount: Math.round(between(40, 220)),
          creationSource: "web",
          lineage: { rootThreadId: id, parentThreadId: id, relationshipToParent: "subagent" },
          delegatedFrom: undefined,
          handoff: undefined,
          pullRequests: [],
        });
      }
    }
  }
  dayWeights.push({
    day: utc.toISOString().slice(0, 10),
    weight: (count + subagentsToday * 0.35) * Math.exp(gauss() * 0.3),
  });
}

// The year's headline merge.
{
  const createdAt = new Date(YEAR, 8, 18, 1, 12);
  history.devbox.push({
    id: "biggest",
    projectId: "tinder-for-agents",
    title: "Delete the legacy dashboard",
    providerInstanceId: "claudeAgent",
    modelSelection: { model: "claude-opus-5-5" },
    createdAt: iso(createdAt),
    updatedAt: iso(new Date(createdAt.getTime() + DAY)),
    itemCount: 1_284,
    creationSource: "web",
    lineage: { rootThreadId: "biggest", parentThreadId: null, relationshipToParent: null },
    pullRequests: [
      {
        source: "agent",
        url: "https://example.invalid/tinder-for-agents/pull/404",
        snapshot: {
          state: "merged",
          title: "Delete the legacy dashboard",
          additions: 212,
          deletions: 48_913,
          mergedAt: new Date(createdAt.getTime() + 0.2 * DAY).toISOString(),
        },
      },
    ],
  });
}

const MODELS = [
  ["claude", "claude-opus-5-5", 181_400_000_000, 68_912],
  ["codex", "gpt-6.2-astra", 79_800_000_000, 38_164],
  ["claude", "claude-fable-5-2", 73_100_000_000, 61_540],
  ["antigravity", "gemini-4-neon", 49_300_000_000, 13_806],
  ["muse", MUSE, 36_200_000_000, 15_277],
  ["cursor", "grok-4.7", 13_100_000_000, 4_118],
  ["claude", "claude-haiku-5-5", 4_600_000_000, 342],
  ["codex", "gpt-6.1-sol", 3_300_000_000, 1_204],
  ["codex", "gpt-6-luna", 1_700_000_000, 119],
] as const;

const totalTokens = MODELS.reduce((sum, row) => sum + row[2], 0);
const costUsd = MODELS.reduce((sum, row) => sum + row[3], 0);

const providers = [...new Set(MODELS.map((row) => row[0]))].map((provider) => ({
  provider,
  totalTokens: MODELS.filter((row) => row[0] === provider).reduce((sum, row) => sum + row[2], 0),
}));

const PEAK_TOKENS = 11_420_000_000;
const weightTotal = dayWeights.reduce((sum, row, i) => sum + (i === PEAK ? 0 : row.weight), 0);
const daily = dayWeights.map((row, i) => {
  const tokens =
    i === PEAK
      ? PEAK_TOKENS
      : Math.round((row.weight / weightTotal) * (totalTokens - PEAK_TOKENS));
  return {
    day: row.day,
    totalTokens: tokens,
    byProvider: new Map(
      providers.map(({ provider, totalTokens: share }) => [
        provider,
        { totalTokens: Math.round((tokens * share) / totalTokens) },
      ]),
    ),
  };
});

const cachedInputTokens = Math.round(totalTokens * 0.933);
const cacheCreationTokens = Math.round(totalTokens * 0.034);
const outputTokens = 1_720_000_000;

export const MERGED_USAGE = {
  totalTokens,
  outputTokens,
  cachedInputTokens,
  cacheCreationTokens,
  uncachedInputTokens: totalTokens - cachedInputTokens - cacheCreationTokens - outputTokens,
  reasoningTokens: 640_000_000,
  costUsd,
  sessions: Object.values(history).reduce((sum, threads) => sum + threads.length, 0),
  daily,
  models: MODELS.map(([provider, model, tokens, cost]) => ({
    provider,
    model,
    totalTokens: tokens,
    costUsd: cost,
  })),
  providers,
  costQuality: { cacheSavingsUsd: 1_247_380 },
  contractMismatches: [],
};

export const HISTORY = MACHINES.map(({ id, label }) => ({
  environmentId: id,
  label,
  threads: history[id],
  isPending: false,
  complete: true,
}));
