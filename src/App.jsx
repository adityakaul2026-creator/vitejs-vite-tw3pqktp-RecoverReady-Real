import React, { useState, useEffect } from 'react';
import {
  Activity,
  Calendar,
  Utensils,
  TrendingUp,
  Home,
  Plus,
  Check,
  Trash2,
  Briefcase,
  Heart,
  Target,
  ChevronLeft,
  ChevronRight,
  Settings,
  Award,
  Sun,
  Coffee,
  Moon,
  ClipboardList,
  Copy,
  Sparkles,
} from 'lucide-react';

/* =========================================================================
   ACL RECOVERY TRACKER
   -------------------------------------------------------------------------
   A single-file prototype of a tracking app for athletes recovering from
   an ACL reconstruction. Built so it can be split into a real app later
   (see notes at the bottom of this file).

   Storage keys used (all personal/non-shared):
     acl:profile      -> { name, surgeryDate, sport, manualOverride, manualPhaseId, manualDays }
     acl:workouts     -> [{ id, date, time, name, phase, notes, done, painAfter }]
     acl:meals        -> [{ id, date, type, name, antiInflam, notes }]
     acl:events       -> [{ id, date, time, title, kind, notes }]
     acl:checkins     -> [{ date, pain, romFlex, romExt, mood, sleepHrs }]
   ========================================================================= */

// --- Recovery phases (a reasonable, generic framework — your PT's plan wins)
const PHASES = [
  {
    id: 1,
    name: 'Acute',
    weeks: [0, 2],
    focus: 'Reduce swelling, regain extension, gentle ROM',
  },
  {
    id: 2,
    name: 'Early',
    weeks: [2, 6],
    focus: 'Full extension, 120°+ flexion, normal gait',
  },
  {
    id: 3,
    name: 'Strength',
    weeks: [6, 12],
    focus: 'Quad/hamstring strength, balance, single-leg work',
  },
  {
    id: 4,
    name: 'Functional',
    weeks: [12, 24],
    focus: 'Jogging, plyo basics, change of direction',
  },
  {
    id: 5,
    name: 'Return Prep',
    weeks: [24, 36],
    focus: 'Sport-specific drills, agility, contact prep',
  },
  {
    id: 6,
    name: 'Return',
    weeks: [36, 99],
    focus: 'Graded return to play, ongoing maintenance',
  },
];

const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtDate = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

function getPhase(profile) {
  if (!profile) return null;
  // Manual override path: user has explicitly set their phase + days
  if (profile.manualOverride) {
    const p = PHASES.find((x) => x.id === profile.manualPhaseId) || PHASES[0];
    const days = Math.max(0, Number(profile.manualDays) || 0);
    return { ...p, days, weeks: Math.floor(days / 7) };
  }
  // Automatic path: derive from surgery date
  if (!profile.surgeryDate) return null;
  const days = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(profile.surgeryDate).getTime()) / 86400000
    )
  );
  const weeks = days / 7;
  const phase =
    PHASES.find((p) => weeks >= p.weeks[0] && weeks < p.weeks[1]) ||
    PHASES[PHASES.length - 1];
  return { ...phase, days, weeks: Math.floor(weeks) };
}

// --- Tiny storage wrapper (graceful if window.storage not available locally)
const store = {
  async get(key) {
    try {
      const r = await window.storage.get(key);
      return r ? JSON.parse(r.value) : null;
    } catch {
      return null;
    }
  },
  async set(key, value) {
    try {
      await window.storage.set(key, JSON.stringify(value));
    } catch {}
  },
};

export default function ACLRecoveryTracker() {
  const [tab, setTab] = useState('dashboard');
  const [loaded, setLoaded] = useState(false);

  const [profile, setProfile] = useState({
    name: '',
    surgeryDate: '',
    sport: '',
    manualOverride: false,
    manualPhaseId: 1,
    manualDays: 0,
  });
  const [workouts, setWorkouts] = useState([]);
  const [meals, setMeals] = useState([]);
  const [events, setEvents] = useState([]);
  const [checkins, setCheckins] = useState([]);

  // Load once on mount
  useEffect(() => {
    (async () => {
      setProfile(
        (await store.get('acl:profile')) || {
          name: '',
          surgeryDate: '',
          sport: '',
          manualOverride: false,
          manualPhaseId: 1,
          manualDays: 0,
        }
      );
      setWorkouts((await store.get('acl:workouts')) || []);
      setMeals((await store.get('acl:meals')) || []);
      setEvents((await store.get('acl:events')) || []);
      setCheckins((await store.get('acl:checkins')) || []);
      setLoaded(true);
    })();
  }, []);

  // Persist on change
  useEffect(() => {
    if (loaded) store.set('acl:profile', profile);
  }, [profile, loaded]);
  useEffect(() => {
    if (loaded) store.set('acl:workouts', workouts);
  }, [workouts, loaded]);
  useEffect(() => {
    if (loaded) store.set('acl:meals', meals);
  }, [meals, loaded]);
  useEffect(() => {
    if (loaded) store.set('acl:events', events);
  }, [events, loaded]);
  useEffect(() => {
    if (loaded) store.set('acl:checkins', checkins);
  }, [checkins, loaded]);

  const phase = getPhase(profile);

  return (
    <div
      className="min-h-screen bg-stone-50 text-stone-900"
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      {/* Google fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600&display=swap');
        .display { font-family: 'Fraunces', Georgia, serif; letter-spacing: -0.02em; }
      `}</style>

      <Header profile={profile} phase={phase} />

      <main className="max-w-4xl mx-auto px-5 pb-32">
        {!profile.surgeryDate && !profile.manualOverride && loaded && (
          <SetupCard profile={profile} setProfile={setProfile} />
        )}

        {tab === 'dashboard' && (
          <Dashboard
            phase={phase}
            workouts={workouts}
            meals={meals}
            events={events}
            checkins={checkins}
            onCheckin={(c) => setCheckins(upsertByDate(checkins, c))}
            onJumpToPlanner={() => setTab('planner')}
          />
        )}
        {tab === 'planner' && (
          <Planner
            workouts={workouts}
            setWorkouts={setWorkouts}
            meals={meals}
            setMeals={setMeals}
            events={events}
            setEvents={setEvents}
            phase={phase}
          />
        )}
        {tab === 'workouts' && (
          <Workouts
            workouts={workouts}
            setWorkouts={setWorkouts}
            phase={phase}
          />
        )}
        {tab === 'meals' && <Meals meals={meals} setMeals={setMeals} />}
        {tab === 'schedule' && (
          <Schedule events={events} setEvents={setEvents} />
        )}
        {tab === 'progress' && (
          <Progress checkins={checkins} workouts={workouts} />
        )}
        {tab === 'settings' && (
          <SettingsView profile={profile} setProfile={setProfile} />
        )}
      </main>

      <TabBar tab={tab} setTab={setTab} />
    </div>
  );
}

/* ---------- helpers ---------- */
const uid = () => Math.random().toString(36).slice(2, 10);
function upsertByDate(arr, item) {
  const i = arr.findIndex((x) => x.date === item.date);
  if (i === -1) return [...arr, item];
  const c = [...arr];
  c[i] = { ...c[i], ...item };
  return c;
}

/* ---------- Header ---------- */
function Header({ profile, phase }) {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="max-w-4xl mx-auto px-5 py-6 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-emerald-700 font-semibold">
            Recovery Tracker
          </p>
          <h1 className="display text-3xl sm:text-4xl text-stone-900 mt-1">
            {profile.name ? `Hi, ${profile.name}` : 'Your road back.'}
          </h1>
        </div>
        {phase && (
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest text-stone-500">
              Day
            </div>
            <div className="display text-3xl text-emerald-800">
              {phase.days}
            </div>
          </div>
        )}
      </div>
      {phase && (
        <div className="max-w-4xl mx-auto px-5 pb-5">
          <div className="flex items-center gap-2 text-sm text-stone-600">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-600"></span>
            <span className="font-medium text-stone-800">
              Phase {phase.id} · {phase.name}
            </span>
            <span className="text-stone-400">—</span>
            <span>{phase.focus}</span>
          </div>
        </div>
      )}
    </header>
  );
}

/* ---------- Setup ---------- */
function SetupCard({ profile, setProfile }) {
  const [draft, setDraft] = useState(profile);
  return (
    <section className="mt-6 rounded-2xl bg-white border border-stone-200 p-6 shadow-sm">
      <h2 className="display text-2xl mb-1">Let's set you up</h2>
      <p className="text-stone-600 text-sm mb-5">
        A few details so the app can track your recovery phase automatically.
      </p>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Your name">
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            placeholder="Alex"
          />
        </Field>
        <Field label="Surgery date">
          <input
            type="date"
            value={draft.surgeryDate}
            onChange={(e) =>
              setDraft({ ...draft, surgeryDate: e.target.value })
            }
            className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
          />
        </Field>
        <Field label="Sport">
          <input
            value={draft.sport}
            onChange={(e) => setDraft({ ...draft, sport: e.target.value })}
            className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            placeholder="Soccer, basketball…"
          />
        </Field>
      </div>
      <button
        onClick={() => setProfile(draft)}
        className="mt-5 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
      >
        Save and continue
      </button>
    </section>
  );
}

const Field = ({ label, children }) => (
  <label className="block">
    <span className="block text-xs uppercase tracking-wider text-stone-500 mb-1.5 font-semibold">
      {label}
    </span>
    {children}
  </label>
);

/* ---------- Dashboard ---------- */
function Dashboard({
  phase,
  workouts,
  meals,
  events,
  checkins,
  onCheckin,
  onJumpToPlanner,
}) {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const todaysCheckin = checkins.find((c) => c.date === today);
  const todayWorkouts = workouts.filter((w) => w.date === today);
  const todayMeals = meals.filter((m) => m.date === today);
  const todayEvents = events.filter((e) => e.date === today);
  const tomorrowCount =
    workouts.filter((w) => w.date === tomorrow).length +
    meals.filter((m) => m.date === tomorrow).length +
    events.filter((e) => e.date === tomorrow).length;

  const phaseProgress = phase
    ? Math.min(
        100,
        Math.round(
          ((phase.weeks - PHASES[phase.id - 1].weeks[0]) /
            (PHASES[phase.id - 1].weeks[1] - PHASES[phase.id - 1].weeks[0])) *
            100
        )
      )
    : 0;

  return (
    <div className="mt-6 space-y-6">
      {/* Phase progress */}
      {phase && (
        <section className="rounded-2xl bg-emerald-900 text-emerald-50 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-emerald-300">
                Current Phase
              </p>
              <h2 className="display text-2xl mt-1">
                Phase {phase.id} · {phase.name}
              </h2>
            </div>
            <Award className="w-8 h-8 text-emerald-300" />
          </div>
          <div className="w-full h-2 bg-emerald-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${phaseProgress}%` }}
            />
          </div>
          <p className="text-sm mt-3 text-emerald-100">{phase.focus}</p>
        </section>
      )}

      {/* Plan tomorrow CTA */}
      <button
        onClick={onJumpToPlanner}
        className="w-full rounded-2xl bg-white border border-stone-200 hover:border-emerald-600 transition p-5 flex items-center gap-4 text-left"
      >
        <span className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
          <ClipboardList className="w-5 h-5 text-amber-700" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="font-medium text-stone-900">Plan tomorrow</div>
          <div className="text-sm text-stone-500">
            {tomorrowCount > 0
              ? `${tomorrowCount} item${
                  tomorrowCount === 1 ? '' : 's'
                } already scheduled`
              : 'Map out workouts, meals, and appointments before the day starts'}
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-stone-400" />
      </button>

      {/* Today's check-in */}
      <section className="rounded-2xl bg-white border border-stone-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="display text-xl">Today's check-in</h3>
          <span className="text-xs text-stone-500">{fmtDate(today)}</span>
        </div>
        <CheckinForm
          existing={todaysCheckin}
          onSubmit={(c) => onCheckin({ ...c, date: today })}
        />
      </section>

      {/* Today summary */}
      <section className="grid sm:grid-cols-3 gap-3">
        <SummaryCard
          icon={Activity}
          label="Workouts today"
          value={todayWorkouts.length}
          done={todayWorkouts.filter((w) => w.done).length}
        />
        <SummaryCard
          icon={Utensils}
          label="Meals logged"
          value={todayMeals.length}
        />
        <SummaryCard
          icon={Calendar}
          label="Events"
          value={todayEvents.length}
        />
      </section>

      {/* Today list */}
      {todayWorkouts.length + todayEvents.length > 0 && (
        <section className="rounded-2xl bg-white border border-stone-200 p-6">
          <h3 className="display text-xl mb-4">On your plate today</h3>
          <ul className="space-y-2">
            {todayEvents.map((e) => (
              <li key={e.id} className="flex items-center gap-3 text-sm">
                <Briefcase className="w-4 h-4 text-stone-400" />
                <span className="text-stone-500 w-14">{e.time || '—'}</span>
                <span className="font-medium">{e.title}</span>
                <span className="text-xs text-stone-500 capitalize">
                  · {e.kind}
                </span>
              </li>
            ))}
            {todayWorkouts.map((w) => (
              <li key={w.id} className="flex items-center gap-3 text-sm">
                <Activity
                  className={`w-4 h-4 ${
                    w.done ? 'text-emerald-600' : 'text-stone-400'
                  }`}
                />
                <span className="text-stone-500 w-14">workout</span>
                <span
                  className={`font-medium ${
                    w.done ? 'line-through text-stone-400' : ''
                  }`}
                >
                  {w.name}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const SummaryCard = ({ icon: Icon, label, value, done }) => (
  <div className="rounded-2xl bg-white border border-stone-200 p-5">
    <Icon className="w-5 h-5 text-emerald-700 mb-3" />
    <div className="display text-3xl text-stone-900">
      {done !== undefined ? `${done}/${value}` : value}
    </div>
    <div className="text-xs uppercase tracking-wider text-stone-500 mt-1">
      {label}
    </div>
  </div>
);

function CheckinForm({ existing, onSubmit }) {
  const [pain, setPain] = useState(existing?.pain ?? 3);
  const [romFlex, setRomFlex] = useState(existing?.romFlex ?? 90);
  const [romExt, setRomExt] = useState(existing?.romExt ?? 0);
  const [mood, setMood] = useState(existing?.mood ?? 3);
  const [sleepHrs, setSleep] = useState(existing?.sleepHrs ?? 7);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(false);
  }, [pain, romFlex, romExt, mood, sleepHrs]);

  return (
    <div className="grid sm:grid-cols-2 gap-5">
      <Slider
        label="Pain (0–10)"
        min={0}
        max={10}
        value={pain}
        onChange={setPain}
        accent="rose"
      />
      <Slider
        label="Mood (1–5)"
        min={1}
        max={5}
        value={mood}
        onChange={setMood}
        accent="amber"
      />
      <Slider
        label="Knee flexion (°)"
        min={0}
        max={140}
        value={romFlex}
        onChange={setRomFlex}
        accent="emerald"
      />
      <Slider
        label="Knee extension (°)"
        min={-10}
        max={10}
        value={romExt}
        onChange={setRomExt}
        accent="emerald"
      />
      <Slider
        label="Sleep (hours)"
        min={0}
        max={12}
        value={sleepHrs}
        onChange={setSleep}
        accent="sky"
      />
      <div className="flex items-end">
        <button
          onClick={() => {
            onSubmit({ pain, romFlex, romExt, mood, sleepHrs });
            setSaved(true);
          }}
          className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium w-full sm:w-auto"
        >
          {saved ? '✓ Saved' : 'Save check-in'}
        </button>
      </div>
    </div>
  );
}

const Slider = ({ label, min, max, value, onChange, accent }) => (
  <label className="block">
    <div className="flex justify-between items-baseline mb-1">
      <span className="text-xs uppercase tracking-wider text-stone-500 font-semibold">
        {label}
      </span>
      <span className={`display text-lg text-${accent}-700`}>{value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-emerald-700"
    />
  </label>
);

/* ---------- Workouts ---------- */
function Workouts({ workouts, setWorkouts, phase }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    name: '',
    date: todayISO(),
    notes: '',
    phase: phase?.id || 1,
  });

  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  const grouped = sorted.reduce((acc, w) => {
    (acc[w.date] = acc[w.date] || []).push(w);
    return acc;
  }, {});

  const add = () => {
    if (!draft.name.trim()) return;
    setWorkouts([
      { ...draft, id: uid(), done: false, painAfter: null },
      ...workouts,
    ]);
    setDraft({ name: '', date: todayISO(), notes: '', phase: phase?.id || 1 });
    setAdding(false);
  };
  const toggle = (id) =>
    setWorkouts(
      workouts.map((w) => (w.id === id ? { ...w, done: !w.done } : w))
    );
  const remove = (id) => setWorkouts(workouts.filter((w) => w.id !== id));

  return (
    <div className="mt-6 space-y-6">
      <SectionHead
        title="Workouts & rehab"
        subtitle="Log PT exercises, gym sessions, and conditioning."
        action={<AddBtn onClick={() => setAdding(!adding)} open={adding} />}
      />

      {adding && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 grid sm:grid-cols-2 gap-3">
          <Field label="Workout name">
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Quad sets, leg press, pool run..."
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Date">
            <input
              type="date"
              value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Notes (sets, reps, weights, how it felt)">
            <textarea
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              rows="2"
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600 sm:col-span-2"
            />
          </Field>
          <div className="flex items-end">
            <button
              onClick={add}
              className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
            >
              Add workout
            </button>
          </div>
        </div>
      )}

      {Object.keys(grouped).length === 0 && (
        <Empty msg="No workouts yet. Tap + to log your first one." />
      )}

      {Object.entries(grouped).map(([date, items]) => (
        <div key={date}>
          <h4 className="text-xs uppercase tracking-widest text-stone-500 font-semibold mb-2">
            {fmtDate(date)}
          </h4>
          <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
            {items.map((w) => (
              <li key={w.id} className="px-5 py-4 flex items-center gap-4">
                <button
                  onClick={() => toggle(w.id)}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition
                          ${
                            w.done
                              ? 'bg-emerald-700 border-emerald-700'
                              : 'border-stone-300'
                          }`}
                >
                  {w.done && <Check className="w-4 h-4 text-white" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div
                    className={`font-medium ${
                      w.done ? 'line-through text-stone-400' : 'text-stone-900'
                    }`}
                  >
                    {w.name}
                  </div>
                  {w.notes && (
                    <div className="text-sm text-stone-500 mt-0.5">
                      {w.notes}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => remove(w.id)}
                  className="text-stone-300 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ---------- Meals ---------- */
function Meals({ meals, setMeals }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    name: '',
    type: 'breakfast',
    date: todayISO(),
    antiInflam: false,
    notes: '',
  });

  const sorted = [...meals].sort((a, b) => b.date.localeCompare(a.date));
  const grouped = sorted.reduce((acc, m) => {
    (acc[m.date] = acc[m.date] || []).push(m);
    return acc;
  }, {});

  const add = () => {
    if (!draft.name.trim()) return;
    setMeals([{ ...draft, id: uid() }, ...meals]);
    setDraft({
      name: '',
      type: 'breakfast',
      date: todayISO(),
      antiInflam: false,
      notes: '',
    });
    setAdding(false);
  };
  const remove = (id) => setMeals(meals.filter((m) => m.id !== id));

  return (
    <div className="mt-6 space-y-6">
      <SectionHead
        title="Meals"
        subtitle="Track what you eat — flag anti-inflammatory choices that support healing."
        action={<AddBtn onClick={() => setAdding(!adding)} open={adding} />}
      />

      {adding && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 grid sm:grid-cols-2 gap-3">
          <Field label="What did you eat?">
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Salmon, sweet potato, broccoli..."
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Meal type">
            <select
              value={draft.type}
              onChange={(e) => setDraft({ ...draft, type: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
          </Field>
          <Field label="Date">
            <input
              type="date"
              value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <label className="flex items-end gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={draft.antiInflam}
              onChange={(e) =>
                setDraft({ ...draft, antiInflam: e.target.checked })
              }
              className="w-4 h-4 accent-emerald-700"
            />
            Anti-inflammatory meal
          </label>
          <Field label="Notes">
            <input
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600 sm:col-span-2"
            />
          </Field>
          <div className="flex items-end sm:col-span-2">
            <button
              onClick={add}
              className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
            >
              Add meal
            </button>
          </div>
        </div>
      )}

      {Object.keys(grouped).length === 0 && (
        <Empty msg="No meals logged yet." />
      )}

      {Object.entries(grouped).map(([date, items]) => (
        <div key={date}>
          <h4 className="text-xs uppercase tracking-widest text-stone-500 font-semibold mb-2">
            {fmtDate(date)}
          </h4>
          <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
            {items.map((m) => (
              <li key={m.id} className="px-5 py-4 flex items-center gap-4">
                <span className="text-xs uppercase tracking-wider text-stone-500 w-20 font-semibold">
                  {m.type}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-stone-900">{m.name}</div>
                  {m.notes && (
                    <div className="text-sm text-stone-500 mt-0.5">
                      {m.notes}
                    </div>
                  )}
                </div>
                {m.antiInflam && (
                  <span className="text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 font-medium">
                    anti-inflam
                  </span>
                )}
                <button
                  onClick={() => remove(m.id)}
                  className="text-stone-300 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ---------- Schedule ---------- */
function Schedule({ events, setEvents }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    title: '',
    date: todayISO(),
    time: '',
    kind: 'pt',
    notes: '',
  });

  const upcoming = [...events]
    .filter((e) => e.date >= todayISO())
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = [...events]
    .filter((e) => e.date < todayISO())
    .sort((a, b) => b.date.localeCompare(a.date));

  const add = () => {
    if (!draft.title.trim()) return;
    setEvents([{ ...draft, id: uid() }, ...events]);
    setDraft({ title: '', date: todayISO(), time: '', kind: 'pt', notes: '' });
    setAdding(false);
  };
  const remove = (id) => setEvents(events.filter((e) => e.id !== id));

  return (
    <div className="mt-6 space-y-6">
      <SectionHead
        title="Schedule"
        subtitle="PT appointments, doctor visits, work shifts, classes — all in one place."
        action={<AddBtn onClick={() => setAdding(!adding)} open={adding} />}
      />

      {adding && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 grid sm:grid-cols-2 gap-3">
          <Field label="Title">
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="PT with Dr. Smith"
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Type">
            <select
              value={draft.kind}
              onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="pt">Physical therapy</option>
              <option value="doctor">Doctor / surgeon</option>
              <option value="work">Work / job</option>
              <option value="class">Class / school</option>
              <option value="personal">Personal</option>
            </select>
          </Field>
          <Field label="Date">
            <input
              type="date"
              value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Time">
            <input
              type="time"
              value={draft.time}
              onChange={(e) => setDraft({ ...draft, time: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Notes">
            <input
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600 sm:col-span-2"
            />
          </Field>
          <div className="flex items-end sm:col-span-2">
            <button
              onClick={add}
              className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
            >
              Add to schedule
            </button>
          </div>
        </div>
      )}

      <h4 className="text-xs uppercase tracking-widest text-stone-500 font-semibold">
        Upcoming
      </h4>
      {upcoming.length === 0 && (
        <Empty msg="Nothing scheduled. Add a PT appointment to get started." />
      )}
      <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
        {upcoming.map((e) => (
          <EventRow key={e.id} e={e} onRemove={() => remove(e.id)} />
        ))}
      </ul>

      {past.length > 0 && (
        <>
          <h4 className="text-xs uppercase tracking-widest text-stone-500 font-semibold pt-4">
            Past
          </h4>
          <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100 opacity-70">
            {past.slice(0, 10).map((e) => (
              <EventRow key={e.id} e={e} onRemove={() => remove(e.id)} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const KIND_LABELS = {
  pt: 'PT',
  doctor: 'Doctor',
  work: 'Work',
  class: 'Class',
  personal: 'Personal',
};
const KIND_COLOR = {
  pt: 'emerald',
  doctor: 'sky',
  work: 'amber',
  class: 'violet',
  personal: 'stone',
};

const EventRow = ({ e, onRemove }) => (
  <li className="px-5 py-4 flex items-center gap-4">
    <div className="text-center w-14">
      <div className="text-xs uppercase tracking-wider text-stone-500">
        {fmtDate(e.date).split(',')[0]}
      </div>
      <div className="display text-xl">
        {new Date(e.date + 'T00:00:00').getDate()}
      </div>
    </div>
    <span
      className={`text-xs px-2 py-1 rounded-full bg-${
        KIND_COLOR[e.kind]
      }-100 text-${KIND_COLOR[e.kind]}-800 font-medium`}
    >
      {KIND_LABELS[e.kind]}
    </span>
    <div className="flex-1 min-w-0">
      <div className="font-medium text-stone-900">{e.title}</div>
      {(e.time || e.notes) && (
        <div className="text-sm text-stone-500 mt-0.5">
          {e.time && <span className="mr-2">{e.time}</span>}
          {e.notes}
        </div>
      )}
    </div>
    <button onClick={onRemove} className="text-stone-300 hover:text-rose-600">
      <Trash2 className="w-4 h-4" />
    </button>
  </li>
);

/* ---------- Progress ---------- */
function Progress({ checkins, workouts }) {
  const sorted = [...checkins].sort((a, b) => a.date.localeCompare(b.date));
  const last14 = sorted.slice(-14);

  const avgPain = sorted.length
    ? (sorted.reduce((s, c) => s + c.pain, 0) / sorted.length).toFixed(1)
    : '—';
  const bestFlex = sorted.length
    ? Math.max(...sorted.map((c) => c.romFlex))
    : '—';
  const totalWorkouts = workouts.filter((w) => w.done).length;

  return (
    <div className="mt-6 space-y-6">
      <SectionHead
        title="Progress"
        subtitle="See trends across pain, range of motion, and consistency."
      />

      <div className="grid sm:grid-cols-3 gap-3">
        <SummaryCard icon={Heart} label="Avg pain" value={avgPain} />
        <SummaryCard icon={Target} label="Best flexion (°)" value={bestFlex} />
        <SummaryCard
          icon={TrendingUp}
          label="Workouts done"
          value={totalWorkouts}
        />
      </div>

      {last14.length > 0 ? (
        <section className="rounded-2xl bg-white border border-stone-200 p-6">
          <h3 className="display text-xl mb-4">Last 14 days</h3>
          <MiniChart
            data={last14}
            accessor="pain"
            label="Pain (0–10)"
            color="#e11d48"
            max={10}
          />
          <MiniChart
            data={last14}
            accessor="romFlex"
            label="Knee flexion (°)"
            color="#047857"
            max={140}
          />
        </section>
      ) : (
        <Empty msg="No check-ins yet. Submit one on the dashboard to start tracking trends." />
      )}
    </div>
  );
}

function MiniChart({ data, accessor, label, color, max }) {
  const w = 600,
    h = 80,
    pad = 6;
  const step = (w - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((d, i) => [
    pad + i * step,
    h - pad - (d[accessor] / max) * (h - pad * 2),
  ]);
  const path = points
    .map((p, i) => (i === 0 ? `M ${p[0]} ${p[1]}` : `L ${p[0]} ${p[1]}`))
    .join(' ');
  return (
    <div className="mb-5">
      <div className="text-xs uppercase tracking-wider text-stone-500 font-semibold mb-2">
        {label}
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-20">
        <path d={path} fill="none" stroke={color} strokeWidth="2" />
        {points.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="3" fill={color} />
        ))}
      </svg>
    </div>
  );
}

/* ---------- Planner ----------
   The Planner is for designing your day BEFORE it begins.
   It pulls from the same workouts/meals/events stores, but presents
   them as a single editable day plan organized by time of day.
*/
function Planner({
  workouts,
  setWorkouts,
  meals,
  setMeals,
  events,
  setEvents,
  phase,
}) {
  const [date, setDate] = useState(todayISO());
  const [adding, setAdding] = useState(null); // 'workout' | 'meal' | 'event' | null

  // All items for selected date
  const dayWorkouts = workouts.filter((w) => w.date === date);
  const dayMeals = meals.filter((m) => m.date === date);
  const dayEvents = events.filter((e) => e.date === date);

  // Combine into a unified, time-sorted feed
  const items = [
    ...dayEvents.map((e) => ({
      kind: 'event',
      id: e.id,
      time: e.time || '',
      title: e.title,
      sub: KIND_LABELS[e.kind] + (e.notes ? ` · ${e.notes}` : ''),
      raw: e,
    })),
    ...dayWorkouts.map((w) => ({
      kind: 'workout',
      id: w.id,
      time: w.time || '',
      title: w.name,
      sub: w.notes || 'Workout',
      raw: w,
    })),
    ...dayMeals.map((m) => ({
      kind: 'meal',
      id: m.id,
      time: m.time || mealDefaultTime(m.type),
      title: m.name,
      sub: capitalize(m.type) + (m.antiInflam ? ' · anti-inflam' : ''),
      raw: m,
    })),
  ].sort((a, b) => (a.time || 'z').localeCompare(b.time || 'z'));

  // Group by time of day
  const groups = {
    morning: items.filter((i) => i.time && i.time < '12:00'),
    afternoon: items.filter((i) => i.time >= '12:00' && i.time < '17:00'),
    evening: items.filter((i) => i.time >= '17:00'),
    untimed: items.filter((i) => !i.time),
  };

  const today = todayISO();
  const isToday = date === today;
  const isFuture = date > today;
  const isPast = date < today;

  const removeItem = (kind, id) => {
    if (kind === 'workout') setWorkouts(workouts.filter((w) => w.id !== id));
    if (kind === 'meal') setMeals(meals.filter((m) => m.id !== id));
    if (kind === 'event') setEvents(events.filter((e) => e.id !== id));
  };

  const toggleWorkoutDone = (id) =>
    setWorkouts(
      workouts.map((w) => (w.id === id ? { ...w, done: !w.done } : w))
    );

  // Copy yesterday's plan to selected date
  const copyFromYesterday = () => {
    const prev = addDays(date, -1);
    const newWorkouts = workouts
      .filter((w) => w.date === prev)
      .map((w) => ({ ...w, id: uid(), date, done: false }));
    const newMeals = meals
      .filter((m) => m.date === prev)
      .map((m) => ({ ...m, id: uid(), date }));
    const newEvents = events
      .filter((e) => e.date === prev)
      .map((e) => ({ ...e, id: uid(), date }));
    if (newWorkouts.length) setWorkouts([...newWorkouts, ...workouts]);
    if (newMeals.length) setMeals([...newMeals, ...meals]);
    if (newEvents.length) setEvents([...newEvents, ...events]);
  };

  // Apply a rehab-day template
  const applyTemplate = () => {
    const tpl = [
      {
        time: '07:30',
        name: 'Morning ROM + ice',
        notes: '10 min mobility, ice 15 min',
      },
      {
        time: '10:00',
        name: 'PT exercises (home)',
        notes: 'Quad sets, SLR, heel slides',
      },
      {
        time: '16:00',
        name: 'Strength session',
        notes: 'Per PT plan — see notes',
      },
      {
        time: '20:00',
        name: 'Evening stretch + ice',
        notes: 'Stretch, ice 15 min',
      },
    ];
    const phaseId = phase?.id || 1;
    setWorkouts([
      ...tpl.map((t) => ({
        id: uid(),
        date,
        time: t.time,
        name: t.name,
        notes: t.notes,
        phase: phaseId,
        done: false,
        painAfter: null,
      })),
      ...workouts,
    ]);
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Date navigator */}
      <div className="rounded-2xl bg-white border border-stone-200 p-5">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setDate(addDays(date, -1))}
            className="p-2 rounded-lg hover:bg-stone-100 text-stone-700"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="text-center flex-1">
            <div className="text-xs uppercase tracking-widest text-stone-500 font-semibold">
              {isToday ? 'Today' : isFuture ? 'Planning ahead' : 'Past day'}
            </div>
            <div className="display text-2xl text-stone-900 mt-0.5">
              {fmtDate(date)}
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-xs text-stone-500 mt-1 bg-transparent border-0 focus:outline-none cursor-pointer"
            />
          </div>
          <button
            onClick={() => setDate(addDays(date, 1))}
            className="p-2 rounded-lg hover:bg-stone-100 text-stone-700"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        {!isToday && (
          <div className="mt-3 text-center">
            <button
              onClick={() => setDate(today)}
              className="text-xs uppercase tracking-wider text-emerald-700 hover:text-emerald-900 font-semibold"
            >
              ← Jump to today
            </button>
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div className="grid sm:grid-cols-2 gap-3">
        <button
          onClick={copyFromYesterday}
          className="rounded-2xl border border-stone-200 bg-white hover:bg-stone-50 p-4 text-left transition flex items-start gap-3"
        >
          <Copy className="w-5 h-5 text-stone-500 mt-0.5" />
          <div>
            <div className="font-medium text-stone-900">Copy previous day</div>
            <div className="text-xs text-stone-500 mt-0.5">
              Bring everything from {fmtDate(addDays(date, -1))} into this day
            </div>
          </div>
        </button>
        <button
          onClick={applyTemplate}
          className="rounded-2xl border border-stone-200 bg-white hover:bg-stone-50 p-4 text-left transition flex items-start gap-3"
        >
          <Sparkles className="w-5 h-5 text-amber-600 mt-0.5" />
          <div>
            <div className="font-medium text-stone-900">Standard rehab day</div>
            <div className="text-xs text-stone-500 mt-0.5">
              ROM/ice → PT exercises → strength → evening stretch
            </div>
          </div>
        </button>
      </div>

      {/* Add bar */}
      <div className="rounded-2xl bg-white border border-stone-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="display text-lg">Add to this day</h3>
        </div>
        <div className="flex gap-2 flex-wrap">
          <PlannerAddBtn
            icon={Activity}
            label="Workout"
            active={adding === 'workout'}
            onClick={() => setAdding(adding === 'workout' ? null : 'workout')}
          />
          <PlannerAddBtn
            icon={Utensils}
            label="Meal"
            active={adding === 'meal'}
            onClick={() => setAdding(adding === 'meal' ? null : 'meal')}
          />
          <PlannerAddBtn
            icon={Calendar}
            label="Event"
            active={adding === 'event'}
            onClick={() => setAdding(adding === 'event' ? null : 'event')}
          />
        </div>

        {adding === 'workout' && (
          <PlannerWorkoutForm
            date={date}
            phaseId={phase?.id || 1}
            onAdd={(w) => {
              setWorkouts([w, ...workouts]);
              setAdding(null);
            }}
          />
        )}
        {adding === 'meal' && (
          <PlannerMealForm
            date={date}
            onAdd={(m) => {
              setMeals([m, ...meals]);
              setAdding(null);
            }}
          />
        )}
        {adding === 'event' && (
          <PlannerEventForm
            date={date}
            onAdd={(e) => {
              setEvents([e, ...events]);
              setAdding(null);
            }}
          />
        )}
      </div>

      {/* Day plan */}
      {items.length === 0 ? (
        <Empty msg="Nothing planned yet. Use the buttons above, copy yesterday, or apply a template." />
      ) : (
        <div className="space-y-5">
          <DayBlock
            icon={Sun}
            label="Morning"
            items={groups.morning}
            onRemove={removeItem}
            onToggleDone={toggleWorkoutDone}
          />
          <DayBlock
            icon={Coffee}
            label="Afternoon"
            items={groups.afternoon}
            onRemove={removeItem}
            onToggleDone={toggleWorkoutDone}
          />
          <DayBlock
            icon={Moon}
            label="Evening"
            items={groups.evening}
            onRemove={removeItem}
            onToggleDone={toggleWorkoutDone}
          />
          {groups.untimed.length > 0 && (
            <DayBlock
              icon={ClipboardList}
              label="Anytime"
              items={groups.untimed}
              onRemove={removeItem}
              onToggleDone={toggleWorkoutDone}
            />
          )}
        </div>
      )}
    </div>
  );
}

function mealDefaultTime(type) {
  return (
    { breakfast: '08:00', lunch: '12:30', dinner: '18:30', snack: '15:00' }[
      type
    ] || ''
  );
}
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const PlannerAddBtn = ({ icon: Icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition
            ${
              active
                ? 'bg-emerald-800 border-emerald-800 text-white'
                : 'bg-white border-stone-300 text-stone-700 hover:border-emerald-600 hover:text-emerald-800'
            }`}
  >
    <Icon className="w-4 h-4" /> {label}
  </button>
);

function PlannerWorkoutForm({ date, phaseId, onAdd }) {
  const [name, setName] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <div className="mt-4 grid sm:grid-cols-2 gap-3 pt-4 border-t border-stone-100">
      <Field label="Workout name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Quad sets, leg press..."
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <Field label="Time (optional)">
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <Field label="Notes (sets, reps, intent)">
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <div className="flex items-end">
        <button
          onClick={() => {
            if (name.trim())
              onAdd({
                id: uid(),
                date,
                time,
                name,
                notes,
                phase: phaseId,
                done: false,
                painAfter: null,
              });
          }}
          className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
        >
          Add workout
        </button>
      </div>
    </div>
  );
}

function PlannerMealForm({ date, onAdd }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('breakfast');
  const [time, setTime] = useState('');
  const [antiInflam, setAnti] = useState(false);
  return (
    <div className="mt-4 grid sm:grid-cols-2 gap-3 pt-4 border-t border-stone-100">
      <Field label="Meal">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Salmon, sweet potato..."
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <Field label="Type">
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
        >
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="dinner">Dinner</option>
          <option value="snack">Snack</option>
        </select>
      </Field>
      <Field label="Time (optional)">
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <label className="flex items-end gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          checked={antiInflam}
          onChange={(e) => setAnti(e.target.checked)}
          className="w-4 h-4 accent-emerald-700"
        />
        Anti-inflammatory
      </label>
      <div className="sm:col-span-2 flex items-end">
        <button
          onClick={() => {
            if (name.trim())
              onAdd({
                id: uid(),
                date,
                time,
                type,
                name,
                antiInflam,
                notes: '',
              });
          }}
          className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
        >
          Add meal
        </button>
      </div>
    </div>
  );
}

function PlannerEventForm({ date, onAdd }) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [kind, setKind] = useState('pt');
  const [notes, setNotes] = useState('');
  return (
    <div className="mt-4 grid sm:grid-cols-2 gap-3 pt-4 border-t border-stone-100">
      <Field label="Title">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="PT with Dr. Smith"
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <Field label="Type">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
        >
          <option value="pt">Physical therapy</option>
          <option value="doctor">Doctor / surgeon</option>
          <option value="work">Work / job</option>
          <option value="class">Class / school</option>
          <option value="personal">Personal</option>
        </select>
      </Field>
      <Field label="Time">
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <Field label="Notes">
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
        />
      </Field>
      <div className="sm:col-span-2 flex items-end">
        <button
          onClick={() => {
            if (title.trim())
              onAdd({ id: uid(), date, time, title, kind, notes });
          }}
          className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
        >
          Add event
        </button>
      </div>
    </div>
  );
}

const PLAN_ICON = { workout: Activity, meal: Utensils, event: Calendar };
const PLAN_COLOR = { workout: 'emerald', meal: 'amber', event: 'sky' };

function DayBlock({ icon: Icon, label, items, onRemove, onToggleDone }) {
  if (items.length === 0) return null;
  return (
    <section>
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-stone-500" />
        <h4 className="text-xs uppercase tracking-widest text-stone-500 font-semibold">
          {label}
        </h4>
      </div>
      <ul className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100">
        {items.map((i) => {
          const ItemIcon = PLAN_ICON[i.kind];
          const color = PLAN_COLOR[i.kind];
          return (
            <li
              key={`${i.kind}-${i.id}`}
              className="px-5 py-4 flex items-center gap-4"
            >
              <div className="text-sm text-stone-500 w-14 tabular-nums">
                {i.time || '—'}
              </div>
              {i.kind === 'workout' ? (
                <button
                  onClick={() => onToggleDone(i.id)}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition shrink-0
                          ${
                            i.raw.done
                              ? 'bg-emerald-700 border-emerald-700'
                              : 'border-stone-300'
                          }`}
                >
                  {i.raw.done && <Check className="w-4 h-4 text-white" />}
                </button>
              ) : (
                <span
                  className={`w-6 h-6 rounded-full bg-${color}-100 flex items-center justify-center shrink-0`}
                >
                  <ItemIcon className={`w-3.5 h-3.5 text-${color}-700`} />
                </span>
              )}
              <div className="flex-1 min-w-0">
                <div
                  className={`font-medium ${
                    i.raw?.done
                      ? 'line-through text-stone-400'
                      : 'text-stone-900'
                  }`}
                >
                  {i.title}
                </div>
                <div className="text-sm text-stone-500 mt-0.5 truncate">
                  {i.sub}
                </div>
              </div>
              <button
                onClick={() => onRemove(i.kind, i.id)}
                className="text-stone-300 hover:text-rose-600 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Settings ---------- */
function SettingsView({ profile, setProfile }) {
  const [draft, setDraft] = useState(profile);
  const livePhase = getPhase(draft);

  return (
    <div className="mt-6 space-y-6">
      <SectionHead
        title="Settings"
        subtitle="Profile, surgery date, and manual phase control."
      />

      {/* Profile basics */}
      <div className="rounded-2xl bg-white border border-stone-200 p-6">
        <h3 className="display text-lg mb-4">Profile</h3>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Name">
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Surgery date">
            <input
              type="date"
              value={draft.surgeryDate}
              onChange={(e) =>
                setDraft({ ...draft, surgeryDate: e.target.value })
              }
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
          <Field label="Sport">
            <input
              value={draft.sport}
              onChange={(e) => setDraft({ ...draft, sport: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </Field>
        </div>
      </div>

      {/* Phase override */}
      <div className="rounded-2xl bg-white border border-stone-200 p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="display text-lg">Recovery phase</h3>
            <p className="text-sm text-stone-600 mt-1">
              By default this is calculated from your surgery date. Turn on
              manual control if your PT has put you on a different timeline.
            </p>
          </div>
          <Toggle
            checked={draft.manualOverride}
            onChange={(v) => setDraft({ ...draft, manualOverride: v })}
          />
        </div>

        {draft.manualOverride ? (
          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <Field label="Current phase">
              <select
                value={draft.manualPhaseId}
                onChange={(e) =>
                  setDraft({ ...draft, manualPhaseId: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
              >
                {PHASES.map((p) => (
                  <option key={p.id} value={p.id}>
                    Phase {p.id} · {p.name} (typically wk {p.weeks[0]}–
                    {p.weeks[1] === 99 ? '∞' : p.weeks[1]})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Days post-op">
              <input
                type="number"
                min="0"
                max="3650"
                value={draft.manualDays}
                onChange={(e) =>
                  setDraft({ ...draft, manualDays: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </Field>
            <div className="sm:col-span-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
              <span className="font-semibold">Preview:</span> Day{' '}
              {livePhase?.days ?? 0} · Phase {livePhase?.id} · {livePhase?.name}{' '}
              — {livePhase?.focus}
            </div>
          </div>
        ) : (
          <div className="pt-2 text-sm text-stone-600">
            {draft.surgeryDate ? (
              <>
                Auto-calculated from surgery date:{' '}
                <span className="font-medium text-stone-900">
                  Day {livePhase?.days ?? 0} · Phase {livePhase?.id} ·{' '}
                  {livePhase?.name}
                </span>
              </>
            ) : (
              <span className="text-stone-500">
                Add a surgery date above, or turn on manual control.
              </span>
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => setProfile(draft)}
        className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg font-medium"
      >
        Save changes
      </button>
    </div>
  );
}

const Toggle = ({ checked, onChange }) => (
  <button
    onClick={() => onChange(!checked)}
    className={`relative w-12 h-6 rounded-full transition shrink-0
      ${checked ? 'bg-emerald-700' : 'bg-stone-300'}`}
    aria-pressed={checked}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform
      ${checked ? 'translate-x-6' : ''}`}
    />
  </button>
);

/* ---------- Shared bits ---------- */
const SectionHead = ({ title, subtitle, action }) => (
  <div className="flex items-end justify-between gap-4">
    <div>
      <h2 className="display text-2xl">{title}</h2>
      {subtitle && <p className="text-sm text-stone-600 mt-1">{subtitle}</p>}
    </div>
    {action}
  </div>
);

const AddBtn = ({ onClick, open }) => (
  <button
    onClick={onClick}
    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-sm font-medium"
  >
    <Plus
      className={`w-4 h-4 transition-transform ${open ? 'rotate-45' : ''}`}
    />{' '}
    {open ? 'Close' : 'Add'}
  </button>
);

const Empty = ({ msg }) => (
  <div className="rounded-2xl border-2 border-dashed border-stone-200 p-8 text-center text-sm text-stone-500">
    {msg}
  </div>
);

/* ---------- Tab bar ---------- */
function TabBar({ tab, setTab }) {
  const tabs = [
    { id: 'dashboard', label: 'Today', icon: Home },
    { id: 'planner', label: 'Planner', icon: ClipboardList },
    { id: 'workouts', label: 'Workouts', icon: Activity },
    { id: 'meals', label: 'Meals', icon: Utensils },
    { id: 'schedule', label: 'Schedule', icon: Calendar },
    { id: 'progress', label: 'Progress', icon: TrendingUp },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-stone-200 z-10">
      <div className="max-w-4xl mx-auto px-2 flex justify-around">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-1 py-3 px-2 flex-1 transition
                      ${
                        active
                          ? 'text-emerald-800'
                          : 'text-stone-400 hover:text-stone-700'
                      }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] uppercase tracking-wider font-semibold">
                {t.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* =========================================================================
   NOTES FOR TURNING THIS INTO A REAL APP
   -------------------------------------------------------------------------
   When you're ready to ship this beyond a prototype, here's the path:

   1. PORT TO REACT NATIVE (Expo):
      - Replace divs/spans with View/Text, button -> Pressable.
      - Replace Tailwind classes with NativeWind (same syntax) or StyleSheet.
      - Replace window.storage with @react-native-async-storage/async-storage.

   2. SPLIT THIS FILE:
      /src
        /components   (Slider, SummaryCard, EventRow, ...)
        /screens      (Dashboard, Workouts, Meals, Schedule, Progress)
        /lib          (storage.ts, phases.ts, dates.ts)
        /state        (zustand or React Context for the global stores)

   3. ADD A REAL BACKEND (when you want sync across devices):
      - Supabase or Firebase: free tier covers this app easily.
      - One table per data type (workouts, meals, events, checkins).

   4. NICE-TO-HAVES:
      - Reminders (expo-notifications) for PT exercises and meals.
      - Apple Health / Google Fit integration for sleep + steps.
      - Photo of the knee + auto-comparison to track swelling.
      - Export a weekly PDF for your PT/surgeon visits.
      - Share read-only progress with your trainer or PT.

   5. IMPORTANT:
      The phase framework here is a generic ACL recovery template.
      Always defer to your surgeon and physical therapist for the actual plan.
   ========================================================================= */
