"use client";

import { useState, useEffect } from "react";
import * as S from "@/lib/storage";
import { fmtCurrency, fmtDateDisp, daysUntil, parseMoney, formatDate, CAT_ICONS } from "@/lib/utils";
import { getCurrentAndNextMonthHolidays, SPECIAL_HOLIDAYS, getSpecialHolidayDate } from "@/lib/holidays";

const input = "w-full px-2.5 py-2 rounded-lg bg-bg2 border border-line text-[11px] outline-none focus:border-ink min-h-[40px]";

// ── Money input có hiện format VNĐ khi gõ ──
function MoneyInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const n = parseMoney(value);
  return <div>
    <input value={value} onChange={e => onChange(e.target.value)} inputMode="decimal" placeholder={placeholder} className={input} />
    {value.trim() && <p className={`text-[9px] text-right mt-0.5 font-bold ${n == null ? "text-red" : "text-green"}`}>{n == null ? "Sai số tiền" : fmtCurrency(n)}</p>}
  </div>;
}

function SvgIcon({ path, size = 13 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}
const I_TRAVEL = "M9 20l-5.5-4 3.5-1L9 20l5-2 2 2 5-4-8-5-5 2 3-4 9 5 2-2-3-8-2-2-6 4 2 3-7 4-2 3 5 2-4 2";

let notifyCtx: AudioContext | null = null;
export function playNotify() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!notifyCtx) notifyCtx = new Ctx();
    if (notifyCtx.state === "suspended") notifyCtx.resume();
    const g = notifyCtx.createGain(); g.gain.value = 0.4; g.connect(notifyCtx.destination);
    [880, 1174, 1568].forEach((f, i) => { const o = notifyCtx!.createOscillator(); o.frequency.value = f; o.connect(g); o.start(notifyCtx!.currentTime + i * 0.16); o.stop(notifyCtx!.currentTime + i * 0.16 + 0.24); });
  } catch {}
}
if (typeof window !== "undefined") { const u = () => { try { notifyCtx ??= new AudioContext(); notifyCtx.resume(); } catch {} }; window.addEventListener("touchstart", u, { once: true }); window.addEventListener("click", u, { once: true }); }

// ═══ EXPIRY ═══
export function ExpiryManager({ onChanged }: { onChanged: () => void }) {
  const [name, setName] = useState(""); const [price, setPrice] = useState(""); const [days, setDays] = useState(""); const [link, setLink] = useState("");
  const items = S.getExpiringWithin(999).sort((a, b) => a.daysLeft - b.daysLeft);
  return <div className="p-3 space-y-2">
    <div className="text-[10px] font-bold">Hạn sử dụng · pet nhắc trước 1 ngày</div>
    <input value={name} onChange={e => setName(e.target.value)} placeholder="Tên đồ/món" className={input} />
    <MoneyInput value={price} onChange={setPrice} placeholder="Giá mua (VD: 25k, 50000)" />
    <div className="flex gap-1.5"><input value={days} onChange={e => setDays(e.target.value)} inputMode="numeric" placeholder="Dùng được bao nhiêu ngày" className={input} /><input value={link} onChange={e => setLink(e.target.value)} placeholder="Link mua lại (tùy chọn)" className={input} /></div>
    <button onClick={() => { const d = +days || 0, p = parseMoney(price) || 0; if (!name.trim() || d <= 0) return; if (p > 0) S.addExpensePreset({ description: name.trim(), amount: p, category: "shopping" }); S.addExpiryItem({ name: name.trim(), price: p, link: link.trim() || null, boughtDate: formatDate(new Date()), expiryDays: d }); setName(""); setPrice(""); setDays(""); setLink(""); onChanged(); }} className="w-full min-h-[40px] bg-ink text-bg rounded-lg text-[10px] font-bold">Thêm</button>
    {items.map(x => <div key={x.id} className={`flex gap-2 items-center p-2 rounded-lg border ${x.daysLeft <= 1 ? "border-red/50 bg-red/5" : "border-line bg-bg2"}`}>
      <div className="flex-1"><div className="text-[10px] font-bold">{x.name}{x.price > 0 && <span className="text-mute font-normal"> · {fmtCurrency(x.price)}</span>}</div>
      <div className={`text-[9px] ${x.daysLeft <= 1 ? "text-red font-bold" : "text-mute"}`}>{x.daysLeft < 0 ? `Quá hạn ${-x.daysLeft} ngày` : x.daysLeft === 0 ? "HẾT HẠN HÔM NAY!" : `Còn ${x.daysLeft} ngày · ${fmtDateDisp(x.expiryDate)}`}</div></div>
      {x.link && <button onClick={() => window.open(x.link || "", "_blank")} className="px-2 py-1 bg-blue2 text-blue rounded text-[8px] font-bold">Mua</button>}
      <button onClick={() => { S.deleteExpiryItem(x.id); onChanged(); }} className="w-7 h-7 text-mute">✕</button>
    </div>)}
  </div>;
}

// ═══ RECURRING ═══
export function RecurringManager({ onChanged }: { onChanged: () => void }) {
  const [name, setName] = useState(""); const [amount, setAmount] = useState(""); const [next, setNext] = useState(""); const [endDate, setEndDate] = useState(""); const [cycle, setCycle] = useState<S.RecurringItem["cycle"]>("monthly"); const [kind, setKind] = useState<S.RecurringItem["kind"]>("subscription"); const [note, setNote] = useState(""); const [keep, setKeep] = useState(true);
  const items = S.getRecurringDueWithin(999).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)); const kindLabel: Record<S.RecurringItem["kind"], string> = { subscription: "Gói", insurance: "Bảo hiểm", vehicle: "Xe", bill: "Hóa đơn", chore: "Việc", other: "Khác" };
  return <div className="p-3 space-y-2">
    <div className="text-[10px] font-bold">Gia hạn định kỳ</div>
    <input value={name} onChange={e => setName(e.target.value)} placeholder="4G 10k/ngày, Gym 7 tháng, Netflix..." className={input} />
    <div className="grid grid-cols-3 gap-1">{(["subscription", "insurance", "vehicle", "bill", "chore", "other"] as const).map(k => <button key={k} onClick={() => setKind(k)} className={`min-h-[34px] rounded text-[8px] font-bold ${kind === k ? "bg-ink text-bg" : "bg-bg2 border border-line text-mute"}`}>{kindLabel[k]}</button>)}</div>
    <MoneyInput value={amount} onChange={setAmount} placeholder="Số tiền (VD: 10k, 500000)" />
    <div className="grid grid-cols-2 gap-1.5"><select value={cycle} onChange={e => setCycle(e.target.value as S.RecurringItem["cycle"])} className={input}><option value="daily">Hằng ngày</option><option value="weekly">Hàng tuần</option><option value="monthly">Hàng tháng</option><option value="quarterly">Hàng quý</option><option value="yearly">Hàng năm</option></select>
    <label className="text-[9px] text-mute font-bold">Ngày bắt đầu<input type="date" value={next} onChange={e => setNext(e.target.value)} className={`${input} mt-0.5`} /></label></div>
    <label className="text-[9px] text-mute font-bold">Hạn cuối (tùy chọn — VD: gói Gym 7 tháng thì nhập ngày hết hạn)<input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className={`${input} mt-0.5`} /></label>
    <input value={note} onChange={e => setNote(e.target.value)} placeholder="Ghi chú" className={input} />
    <label className="flex gap-2 items-center text-[9px] text-mute"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />Tiếp tục gia hạn</label>
    <button onClick={() => { if (!name.trim() || !next) return; S.addRecurring({ name: name.trim(), kind, amount: parseMoney(amount) || 0, cycle, cycleDays: null, nextDate: next, endDate: endDate || null, note: note.trim() || null, link: null, keep }); setName(""); setAmount(""); setNext(""); setEndDate(""); setNote(""); onChanged(); }} className="w-full min-h-[40px] bg-ink text-bg rounded-lg text-[10px] font-bold">Thêm</button>
    {items.map(r => <div key={r.id} className={`flex gap-2 items-center p-2 rounded-lg border ${r.daysLeft <= 1 ? "border-red/50 bg-red/5" : "border-line bg-bg2"}`}>
      <div className="flex-1"><div className="text-[10px] font-bold">{r.name}{r.keep === false && <span className="text-gold text-[8px]"> · CÂN NHẮC HỦY</span>}</div>
      <div className={`text-[9px] ${r.daysLeft <= 1 ? "text-red" : "text-mute"}`}>{r.daysLeft < 0 ? `Trễ ${-r.daysLeft} ngày` : r.daysLeft === 0 ? "HÔM NAY" : `Còn ${r.daysLeft} ngày`} · {S.cycleLabel(r)}{r.amount > 0 && ` · ${fmtCurrency(r.amount)}`}</div>
      {r.endDate && <div className={`text-[9px] ${daysUntil(r.endDate) <= 7 ? "text-red font-bold" : "text-mute"}`}>Hết hạn: {fmtDateDisp(r.endDate)}{daysUntil(r.endDate) >= 0 ? ` (còn ${daysUntil(r.endDate)} ngày)` : " (đã hết)"}</div>}</div>
      <button onClick={() => { S.bumpRecurring(r.id); onChanged(); }} className="px-2 min-h-[32px] bg-green2 text-green rounded text-[8px] font-bold">Đã đóng</button>
      <button onClick={() => { S.deleteRecurring(r.id); onChanged(); }} className="w-7 h-7 text-mute">✕</button>
    </div>)}
  </div>;
}

// ═══ CHECKLIST ═══
export function ChecklistManager({ onChanged }: { onChanged: () => void }) {
  const [listId, setListId] = useState<string | null>(null);
  const [newList, setNewList] = useState(""); const [newIcon, setNewIcon] = useState("travel"); const [tripDate, setTripDate] = useState(""); const [remindBefore, setRemindBefore] = useState("1"); const [newItem, setNewItem] = useState("");
  const lists = S.getChecklists(); const current = lists.find(l => l.id === listId) || lists[0] || null;
  const preIconOpts = ["travel", "work", "study", "personal", "chores", "exercise", "eat", "social"] as const;
  return <div className="p-3 space-y-2">
    <div className="text-[10px] font-bold">Checklist mang theo khi đi</div>
    <input value={newList} onChange={e => setNewList(e.target.value)} placeholder="Chủ đề (Du lịch, Đi học...)" className={input} />
    <div className="grid grid-cols-2 gap-1.5">
      <label className="text-[9px] text-mute font-bold">Ngày đi<input type="date" value={tripDate} onChange={e => setTripDate(e.target.value)} className={`${input} mt-0.5`} /></label>
      <label className="text-[9px] text-mute font-bold">Nhắc trước (ngày)<input type="number" value={remindBefore} onChange={e => setRemindBefore(e.target.value)} placeholder="1" className={`${input} mt-0.5`} /></label>
    </div>
    <div className="flex gap-1">{preIconOpts.map(k => <button key={k} onClick={() => setNewIcon(k)} className={`flex-1 min-h-[34px] rounded flex items-center justify-center ${newIcon === k ? "bg-ink text-bg" : "bg-bg2 border border-line"}`}><SvgIcon path={k === "travel" ? I_TRAVEL : CAT_ICONS[k] || CAT_ICONS.other} size={13} /></button>)}</div>
    <button onClick={() => { if (!newList.trim()) return; S.addChecklist({ name: newList.trim(), icon: newIcon, items: [], tripDate: tripDate || null, remindBefore: parseInt(remindBefore) || 1 }); setNewList(""); setTripDate(""); onChanged(); }} className="w-full min-h-[40px] bg-ink text-bg rounded-lg text-[10px] font-bold">+ Tạo checklist</button>
    {lists.map(l => {
      const isCurrent = current?.id === l.id;
      const dl = l.tripDate ? daysUntil(l.tripDate) : null;
      const shouldRemind = l.tripDate && dl !== null && dl <= (l.remindBefore || 1) && l.items.some(i => !i.checked);
      return <div key={l.id}>
        <button onClick={() => setListId(isCurrent ? null : l.id)} className={`w-full min-h-[40px] px-2 rounded-lg flex items-center justify-between text-[10px] font-bold ${isCurrent ? "bg-ink text-bg" : "bg-bg2 border border-line"}`}>
          <span className="flex items-center gap-1"><SvgIcon path={l.icon === "travel" ? I_TRAVEL : CAT_ICONS[l.icon] || CAT_ICONS.other} size={12} />{l.name}{shouldRemind && <span className="text-gold">⚠</span>}</span>
          <span className="text-[9px] font-normal">{l.items.filter(i => i.checked).length}/{l.items.length}{l.tripDate && ` · ${fmtDateDisp(l.tripDate)}`}</span>
        </button>
        {isCurrent && <div className="bg-bg2 rounded-lg border border-line p-2 mt-1 space-y-1.5">
          {l.tripDate && <div className={`text-[9px] font-bold ${dl === 0 ? "text-gold" : dl !== null && dl < 0 ? "text-red" : "text-mute"}`}>{dl === 0 ? "ĐI HÔM NAY!" : dl !== null && dl < 0 ? `Đã qua ${-dl} ngày` : `Còn ${dl} ngày nữa đi`}</div>}
          <div className="flex gap-1.5"><input value={newItem} onChange={e => setNewItem(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && newItem.trim()) { S.addChecklistItem(current!.id, newItem.trim()); setNewItem(""); onChanged(); } }} placeholder="Đồ cần đem..." className={input} /><button onClick={() => { if (newItem.trim()) { S.addChecklistItem(current!.id, newItem.trim()); setNewItem(""); onChanged(); } }} className="px-3 bg-ink text-bg rounded-lg text-[10px] font-bold">+</button></div>
          {l.items.map(it => <div key={it.id} className="flex items-center gap-2 py-0.5 group">
            <button onClick={() => { S.toggleChecklistItem(l.id, it.id); onChanged(); }} className={`w-5 h-5 rounded border-2 flex items-center justify-center text-[9px] ${it.checked ? "bg-green border-green text-bg" : "border-line"}`}>{it.checked && "✓"}</button>
            <span className={`text-[11px] flex-1 ${it.checked ? "line-through text-mute" : ""}`}>{it.name}</span>
            <button onClick={() => { S.deleteChecklistItem(l.id, it.id); onChanged(); }} className="text-mute text-[9px] opacity-100 sm:opacity-0 sm:group-hover:opacity-100">✕</button>
          </div>)}
          {l.items.length > 0 && l.items.every(i => i.checked) && <div className="text-[9px] text-green font-bold text-center py-1">Đủ đồ! Sẵn sàng ✓</div>}
          <div className="flex gap-1"><button onClick={() => { S.resetChecklist(l.id); onChanged(); }} className="text-[8px] text-mute px-1.5 py-1 rounded">↺ Dùng lại</button><button onClick={() => { if (confirm("Xóa?")) { S.deleteChecklist(l.id); setListId(null); onChanged(); } }} className="text-[8px] text-mute hover:text-red px-1.5 py-1 rounded ml-auto">Xóa</button></div>
        </div>}
      </div>;
    })}
  </div>;
}

// ═══ HOLIDAYS — theo tháng hiện tại + tháng sau ═══
function useRealCountdown(targetDate: string) {
  const [tl, setTl] = useState({ d: 0, h: 0, m: 0, s: 0, done: false });
  useEffect(() => {
    const calc = () => {
      const diff = new Date(targetDate + "T00:00:00").getTime() - Date.now();
      if (diff <= 0) { setTl({ d: 0, h: 0, m: 0, s: 0, done: true }); return; }
      setTl({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
        done: false,
      });
    };
    calc();
    const iv = setInterval(calc, 1000);
    return () => clearInterval(iv);
  }, [targetDate]);
  return tl;
}

export function FestiveCountdown({ name, daysLeft, date }: { name: string; daysLeft: number; date: string }) {
  const isXmas = name.includes("Giang") || name.toLowerCase().includes("christmas") || name.includes("Sinh");
  const isTet = name.includes("Tet") || name.includes("Nguy");
  const tl = useRealCountdown(date);
  void daysLeft;
  const fmtN = (n: number) => String(n).padStart(2, "0");

  if (isXmas) return (
    <div className="xmas-card rounded-xl p-3 text-white relative overflow-hidden">
      {[...Array(20)].map((_, i) => (
        <div key={i} className="snow" style={{ width: `${2 + (i % 3)}px`, height: `${2 + (i % 3)}px`, left: `${(i * 5.2) % 100}%`, top: `-10px`, animation: `snow${(i % 4) + 1} ${1.5 + (i % 3) * 0.5}s linear ${i * 0.15}s infinite` }} />
      ))}
      <div className="relative z-10 flex items-center gap-2">
        {/* Detailed Christmas Tree */}
        <svg width="40" height="48" viewBox="0 0 40 48" className="tree-glow shrink-0" fill="none">
          {/* Trunk */}
          <rect x="17" y="42" width="6" height="5" rx="1" fill="#6b3410" />
          {/* Tree body — 5 layered organic curves */}
          <path d="M20 2C16 7 12 11 8 16c3-1 6-2 8-3-5 6-10 11-14 17 4-1 8-2 11-3-4 6-8 11-12 16h36c-4-5-8-10-12-16 3 1 7 2 11 3-4-6-9-11-14-17 2 1 5 2 8 3C28 11 24 7 20 2Z" fill="#0a3d2e" stroke="#2ed573" strokeWidth="0.8" />
          {/* Garlands — curved lines wrapping tree */}
          <path d="M10 16Q20 13 30 16" stroke="#2ed573" strokeWidth="0.5" fill="none" opacity="0.6" />
          <path d="M6 24Q20 20 34 24" stroke="#2ed573" strokeWidth="0.5" fill="none" opacity="0.6" />
          <path d="M4 33Q20 28 36 33" stroke="#2ed573" strokeWidth="0.5" fill="none" opacity="0.6" />
          {/* Ornaments — 8 colorful balls */}
          <circle cx="13" cy="14" r="1.5" fill="#3b82f6" className="light-blink" />
          <circle cx="27" cy="14" r="1.5" fill="#ffd700" className="light-blink" style={{ animationDelay: ".15s" }} />
          <circle cx="9" cy="22" r="1.8" fill="#ef4444" className="light-blink" style={{ animationDelay: ".3s" }} />
          <circle cx="31" cy="22" r="1.5" fill="#a855f7" className="light-blink" style={{ animationDelay: ".45s" }} />
          <circle cx="20" cy="19" r="1.3" fill="#ffd700" className="light-blink" style={{ animationDelay: ".6s" }} />
          <circle cx="7" cy="31" r="1.5" fill="#ec4899" className="light-blink" style={{ animationDelay: ".2s" }} />
          <circle cx="33" cy="31" r="1.8" fill="#ffd700" className="light-blink" style={{ animationDelay: ".35s" }} />
          <circle cx="20" cy="35" r="1.5" fill="#3b82f6" className="light-blink" style={{ animationDelay: ".5s" }} />
          {/* Star on top */}
          <path d="M20 0l1.5 4 4-0.5-2.5 3 1.5 4-4-1.5-4 1.5 1.5-4-2.5-3 4 0.5z" fill="#ffd700" className="light-blink" />
          <circle cx="20" cy="3" r="1" fill="#fff" className="light-blink" style={{ animationDelay: ".1s" }} />
        </svg>
        <div className="flex-1 text-center">
          <div className="xmas-title text-[14px]">Giang Sinh</div>
          {tl.done ? <div className="xmas-num text-xl">HOM NAY!</div> : (
            <div className="flex justify-center items-baseline gap-1 mt-0.5">
              <span className="xmas-num text-xl">{tl.d}</span><span className="text-[8px] text-green-200/50">ng</span>
              <span className="text-[12px] tnum">{fmtN(tl.h)}</span><span className="text-[8px] text-green-200/50">h</span>
              <span className="text-[12px] tnum">{fmtN(tl.m)}</span><span className="text-[8px] text-green-200/50">p</span>
              <span className="text-[12px] tnum a-blink">{fmtN(tl.s)}</span><span className="text-[8px] text-green-200/50">s</span>
            </div>
          )}
          <div className="text-[8px] text-green-200/40 mt-0.5">{fmtDateDisp(date)}</div>
        </div>
      </div>
    </div>
  );

  if (isTet) return (
    <div className="tet-card rounded-xl p-3 text-white relative overflow-hidden">
      <svg className="firework fw1" viewBox="0 0 36 36"><g fill="#ffd700"><circle cx="18" cy="18" r="1.5"/><circle cx="18" cy="4" r="1"/><circle cx="18" cy="32" r="1"/><circle cx="4" cy="18" r="1"/><circle cx="32" cy="18" r="1"/><circle cx="8" cy="8" r=".8"/><circle cx="28" cy="28" r=".8"/></g><g stroke="#ffd700" strokeWidth=".8" fill="none"><line x1="18" y1="6" x2="18" y2="12"/><line x1="18" y1="24" x2="18" y2="30"/><line x1="6" y1="18" x2="12" y2="18"/><line x1="24" y1="18" x2="30" y2="18"/></g></svg>
      <svg className="firework fw2" viewBox="0 0 28 28"><g fill="#ff6b6b"><circle cx="14" cy="14" r="1"/><circle cx="14" cy="3" r=".8"/><circle cx="14" cy="25" r=".8"/><circle cx="3" cy="14" r=".8"/><circle cx="25" cy="14" r=".8"/></g></svg>
      <svg className="firework fw3" viewBox="0 0 24 24"><g fill="#fff"><circle cx="12" cy="12" r=".8"/><circle cx="12" cy="2" r=".6"/><circle cx="12" cy="22" r=".6"/><circle cx="2" cy="12" r=".6"/><circle cx="22" cy="12" r=".6"/></g></svg>
      <div className="relative z-10 flex items-center gap-2">
        <svg width="30" height="38" viewBox="0 0 40 48" className="lantern-sway shrink-0" fill="none">
          <line x1="20" y1="0" x2="20" y2="5" stroke="#ffd700" strokeWidth="1.5"/>
          <path d="M12 5Q20 2 28 5L26 9Q20 7 14 9Z" fill="#ffd700"/>
          <ellipse cx="20" cy="24" rx="14" ry="16" fill="#dc2626"/>
          <ellipse cx="20" cy="24" rx="14" ry="16" fill="none" stroke="#ffd700" strokeWidth="1.5"/>
          <path d="M8 18Q20 16 32 18" stroke="#ffd700" strokeWidth=".6" fill="none" opacity=".5"/>
          <path d="M7 24Q20 22 33 24" stroke="#ffd700" strokeWidth=".6" fill="none" opacity=".5"/>
          <path d="M8 30Q20 32 32 30" stroke="#ffd700" strokeWidth=".6" fill="none" opacity=".5"/>
          <path d="M14 39Q20 41 26 39L28 43Q20 45 12 43Z" fill="#ffd700"/>
          <line x1="20" y1="43" x2="20" y2="48" stroke="#ffd700" strokeWidth="1"/>
          <circle cx="20" cy="48" r="1.5" fill="#ffd700"/>
        </svg>
        <div className="flex-1 text-center">
          <div className="tet-title gold-shimmer text-[14px]">Tet Nguyen Dan</div>
          {tl.done ? <div className="tet-num gold-shimmer text-xl">HOM NAY!</div> : (
            <div className="flex justify-center items-baseline gap-1 mt-0.5">
              <span className="tet-num gold-shimmer text-xl">{tl.d}</span><span className="text-[8px] text-yellow-200/50">ng</span>
              <span className="text-[12px] tnum">{fmtN(tl.h)}</span><span className="text-[8px] text-yellow-200/50">h</span>
              <span className="text-[12px] tnum">{fmtN(tl.m)}</span><span className="text-[8px] text-yellow-200/50">p</span>
              <span className="text-[12px] tnum a-blink">{fmtN(tl.s)}</span><span className="text-[8px] text-yellow-200/50">s</span>
            </div>
          )}
          <div className="text-[8px] text-yellow-200/40 mt-0.5">{fmtDateDisp(date)}</div>
        </div>
      </div>
    </div>
  );
  return null;
}

const THEMES: Record<string, { bg: string; accent: string; label: string; emoji?: string }> = {
  xmas: { bg: "xmas-card", accent: "#2ed573", label: "Giang Sinh", emoji: "🎄" },
  tet: { bg: "tet-card", accent: "#ffd700", label: "Tet Nguyen Dan", emoji: "🏮" },
  women: { bg: "holiday-women", accent: "#f0abfc", label: "Quoc Te Phu Nu", emoji: "🌸" },
  love: { bg: "holiday-love", accent: "#fda4af", label: "Le Tinh Nhan", emoji: "❤️" },
  vnwomen: { bg: "holiday-vnwomen", accent: "#d8b4fe", label: "Phu Nu Viet Nam", emoji: "🌺" },
  teacher: { bg: "holiday-teacher", accent: "#fde68a", label: "Nha Giao", emoji: "📚" },
};

export function ThemedCountdown({ theme, name, daysLeft, date }: { theme: string; name: string; daysLeft: number; date: string }) {
  const t = THEMES[theme] || THEMES.xmas;
  const tl = useRealCountdown(date);
  const fmtN = (n: number) => String(n).padStart(2, "0");
  const isXmas = theme === "xmas", isTet = theme === "tet";
  const isThemed = !isXmas && !isTet;
  return (
    <div className={`rounded-xl p-2.5 text-white relative overflow-hidden ${isXmas ? "xmas-card" : isTet ? "tet-card" : isThemed ? t.bg : ""}`}>
      {isXmas && [...Array(15)].map((_, i) => <div key={i} className="snow" style={{ width: `${2+(i%3)}px`, height: `${2+(i%3)}px`, left: `${(i*6.8)%100}%`, top: `-10px`, animation: `snow${(i%4)+1} ${1.5+(i%3)*.5}s linear ${i*.15}s infinite` }} />)}
      <div className="relative z-10 text-center">
        <div className="text-[12px] font-bold mb-0.5" style={{ textShadow: `0 0 8px ${t.accent}80` }}>{name || t.label}</div>
        {tl.done ? <div className="text-base font-black text-yellow-200">HOM NAY!</div> : (
          <div className="flex justify-center items-baseline gap-0.5">
            <span className="text-lg font-black leading-none" style={{ textShadow: `0 0 10px ${t.accent}60` }}>{tl.d}</span><span className="text-[7px] opacity-60">ng</span>
            <span className="text-[11px] tnum leading-none">{fmtN(tl.h)}</span><span className="text-[7px] opacity-60">h</span>
            <span className="text-[11px] tnum leading-none">{fmtN(tl.m)}</span><span className="text-[7px] opacity-60">p</span>
            <span className="text-[11px] tnum a-blink leading-none">{fmtN(tl.s)}</span><span className="text-[7px] opacity-60">s</span>
          </div>
        )}
        <div className="text-[7px] opacity-40 mt-0.5">{fmtDateDisp(date)}</div>
      </div>
    </div>
  );
}

function GiftSection({ holidayKey, onChanged }: { holidayKey: string; onChanged: () => void }) {
  const [recipient, setRecipient] = useState(""); const [item, setItem] = useState(""); const [amount, setAmount] = useState("");
  const gifts = S.getGiftsByHoliday(holidayKey);
  const total = gifts.reduce((s, g) => s + g.amount, 0); const bought = gifts.filter(g => g.bought).length;
  return <div className="bg-bg2 rounded-lg p-2 mt-1.5 space-y-1.5">
    <div className="text-[9px] font-bold opacity-60">Qua tang ({bought}/{gifts.length}{total > 0 ? ` · ${fmtCurrency(total)}` : ""})</div>
    <div className="flex gap-1">
      <input value={recipient} onChange={e => setRecipient(e.target.value)} placeholder="Cho ai" className={input} />
      <input value={item} onChange={e => setItem(e.target.value)} placeholder="Mua gi" className={input} />
    </div>
    <div className="flex gap-1"><MoneyInput value={amount} onChange={setAmount} placeholder="So tien" /><button onClick={() => { if (!item.trim()) return; S.addGift({ holidayKey, recipient: recipient || "—", itemName: item.trim(), amount: parseMoney(amount) || 0, note: null }); setRecipient(""); setItem(""); setAmount(""); onChanged(); }} className="px-3 min-h-[40px] bg-ink text-bg rounded-lg text-[10px] font-bold shrink-0">+</button></div>
    {gifts.map(g => <div key={g.id} className="flex items-center gap-2 py-0.5 group">
      <button onClick={() => { S.toggleGiftBought(g.id); onChanged(); }} className={`w-4 h-4 rounded border-2 flex items-center justify-center text-[8px] shrink-0 ${g.bought ? "bg-green border-green" : "border-line"}`}>{g.bought && "✓"}</button>
      <span className={`text-[10px] flex-1 truncate ${g.bought ? "line-through opacity-50" : ""}`}>{g.recipient} ← {g.itemName}</span>
      {g.amount > 0 && <span className="text-[9px] opacity-60 tnum shrink-0">{fmtCurrency(g.amount)}</span>}
      <button onClick={() => { S.deleteGift(g.id); onChanged(); }} className="text-[9px] opacity-0 group-hover:opacity-100 text-mute hover:text-red shrink-0">✕</button>
    </div>)}
  </div>;
}

export function HolidaysManager({ onChanged }: { onChanged: () => void }) {
  void onChanged;
  const [name, setName] = useState(""); const [date, setDate] = useState(""); const [note, setNote] = useState(""); const [evEmoji, setEvEmoji] = useState(""); const [evColor, setEvColor] = useState("#6366f1");
  const [, hVersion] = useState(0);
  const hReload = () => { hVersion(v => v + 1); onChanged(); };
  const custom = S.getCustomEvents();
  const holidays = getCurrentAndNextMonthHolidays();
  const curMonth = holidays[0]?.monthLabel || "";
  const nextMonth = holidays.find(h => h.monthLabel !== curMonth)?.monthLabel || "";
  const curHolidays = holidays.filter(h => h.monthLabel === curMonth);
  const nextHolidays = holidays.filter(h => h.monthLabel === nextMonth);
  const pinned = S.getFestiveMain();
  const [expanded, setExpanded] = useState<string | null>(null);
  return <div className="p-3 space-y-1.5">
    <div className="text-[10px] font-bold">Đếm ngược lễ & sự kiện</div>
    {/* Special holidays — sorted by daysLeft, compact list */}
    <div className="text-[8px] font-bold text-mute uppercase">Lễ đặc biệt ({SPECIAL_HOLIDAYS.length})</div>
    {[...SPECIAL_HOLIDAYS].sort((a, b) => { const ia = getSpecialHolidayDate(a.key), ib = getSpecialHolidayDate(b.key); return (ia?.daysLeft || 0) - (ib?.daysLeft || 0); }).map(sh => {
      const info = getSpecialHolidayDate(sh.key); if (!info) return null;
      const isPinned = pinned.includes(sh.key); const isExp = expanded === sh.key;
      return <div key={sh.key}>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setExpanded(isExp ? null : sh.key)} className="flex-1 flex items-center gap-2 text-left">
            <span className="text-[12px]">{({ xmas: "🎄", tet: "🏮", love: "❤️", women: "🌸", vnwomen: "🌺", teacher: "📚" } as Record<string, string>)[sh.theme]}</span>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-bold truncate">{info.name.split("(")[0]}</div>
              <div className="text-[8px] text-mute">{info.daysLeft === 0 ? "HOM NAY!" : `con ${info.daysLeft} ngay`}</div>
            </div>
            <span className="text-[9px] font-bold tnum">{info.daysLeft}d</span>
          </button>
          <button onClick={() => { S.toggleFestiveMain(sh.key); onChanged(); }} title={isPinned ? "Bo khoi track chinh" : "Ghim len track chinh"} className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold ${isPinned ? "bg-green/15 text-green border border-green/20" : "bg-bg2 border border-line text-mute"}`}>{isPinned ? "✓" : "📌"}</button>
        </div>
        {isExp && (
          <div className="mt-1 space-y-1.5">
            <ThemedCountdown theme={sh.theme} name={info.name} daysLeft={info.daysLeft} date={info.date} />
            <GiftSection holidayKey={sh.key} onChanged={onChanged} />
          </div>
        )}
      </div>;
    })}
    {/* Custom events — sorted by daysLeft, with pin */}
    <div className="text-[8px] font-bold text-mute uppercase pt-1">Sự kiện cá nhân</div>
    <div className="space-y-1.5">
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Tên sự kiện (VD: sn ban, hen...)" className={`${input} w-full`} />
      <div className="flex gap-1.5">
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className={`${input} flex-1`} />
        <input value={evColor} onChange={e => setEvColor(e.target.value)} type="color" className="w-10 h-10 shrink-0 rounded-lg border border-line cursor-pointer" title="Chon mau" />
        <button onClick={() => {
          if (!name.trim() || !date) return;
          const fullNote = [note.trim(), evEmoji.trim() || "🎉"].join("|");
          const dl = daysUntil(date);
          const remindDays: number[] = [];
          [7, 14, 21, 30, 60, 90].forEach(d => { if (d < dl) remindDays.push(d); });
          S.addCustomEvent({ name: name.trim(), date, note: fullNote, color: evColor, emoji: evEmoji.trim() || "🎉", remindDays });
          setName(""); setDate(""); setNote(""); setEvEmoji(""); hReload();
        }} className="px-4 min-h-[40px] bg-ink text-bg rounded-lg text-[10px] font-bold shrink-0">Them</button>
      </div>
      {name && <div className="flex gap-1.5"><input value={evEmoji} onChange={e => setEvEmoji(e.target.value)} placeholder="Icon (VD: 🎂)" maxLength={2} className={`${input} w-20 shrink-0`} /><input value={note} onChange={e => setNote(e.target.value)} placeholder="Ghi chu" className={`${input} flex-1`} /></div>}
      {name && date && <div className="text-[8px] text-mute">Pet tu dong nhac truoc: 1 ngay, 1 tuan, 2 tuan, 3 tuan, 1 thang (neu con du ngay)</div>}
    </div>
    {[...custom].sort((a, b) => daysUntil(a.date) - daysUntil(b.date)).map(ev => {
      const dl = daysUntil(ev.date); const isPinned = pinned.includes(`ev_${ev.id}`);
      const past = dl < 0;
      return <div key={ev.id} className={`flex gap-1.5 items-center rounded-lg border px-2 py-1.5 ${dl === 0 ? "border-gold/40 bg-gold/5" : dl <= 3 && !past ? "border-blue/30" : past ? "border-line bg-bg2 opacity-50" : "border-line bg-bg2"}`}>
        <div className="flex-1 flex items-center gap-1.5"><span className="text-[12px]">{ev.note?.split("|")[1] || "🎉"}</span><div><div className="text-[10px] font-bold">{ev.name}</div><div className={`text-[9px] ${dl === 0 ? "text-gold font-bold" : past ? "text-mute" : dl <= 3 ? "text-blue" : "text-mute"}`}>{dl === 0 ? "HOM NAY!" : past ? `da qua ${Math.abs(dl)} ngay` : dl === 1 ? "NGAY MAI" : `con ${dl} ngay`} · {fmtDateDisp(ev.date)}</div></div></div>
        <button onClick={() => { S.toggleFestiveMain(`ev_${ev.id}`); hReload(); }} className={`shrink-0 w-6 h-6 rounded text-[9px] font-bold ${isPinned ? "bg-green/15 text-green" : "text-mute"}`}>{isPinned ? "✓" : "📌"}</button>
        <button onClick={() => { S.deleteCustomEvent(ev.id); hReload(); }} className="w-6 h-6 text-mute hover:text-red">✕</button>
      </div>;
    })}

  </div>;
}

// ═══ OTHERS — Places + Borrows (một bảng, bấm chữ để xem) ═══
export function OthersManager({ onChanged }: { onChanged: () => void }) {
  const [tab, setTab] = useState<"places" | "borrow">("places");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(""); const [address, setAddress] = useState(""); const [note, setNote] = useState(""); const [best, setBest] = useState(""); const [price, setPrice] = useState(""); const [link, setLink] = useState(""); const [phone, setPhone] = useState(""); const [kind, setKind] = useState<S.PlaceItem["kind"]>("food"); const [expandedPlace, setExpandedPlace] = useState<string | null>(null);
  const [borrower, setBorrower] = useState(""); const [item, setItem] = useState(""); const [ret, setRet] = useState(""); const [bNote, setBNote] = useState(""); const [priority, setPriority] = useState(1); const [direction, setDirection] = useState<"lent" | "borrowed">("lent");
  const places = S.getPlaces(), borrows = S.getBorrows();
  return <div className="p-3 space-y-2">
    <div className="grid grid-cols-2 gap-1 bg-bg2 p-1 rounded-lg"><button onClick={() => { setTab("places"); setAdding(false); }} className={`min-h-[34px] rounded text-[9px] font-bold ${tab === "places" ? "bg-ink text-bg" : "text-mute"}`}>Địa điểm ({places.length})</button><button onClick={() => { setTab("borrow"); setAdding(false); }} className={`min-h-[34px] rounded text-[9px] font-bold ${tab === "borrow" ? "bg-ink text-bg" : "text-mute"}`}>Cho mượn ({borrows.length})</button></div>
    {tab === "places" && <>
      {!adding ? <button onClick={() => setAdding(true)} className="w-full min-h-[36px] bg-ink text-bg rounded-lg text-[9px] font-bold">+ Thêm địa điểm</button> : <div className="bg-bg2 border border-line rounded-lg p-2 space-y-1.5">
        <div className="grid grid-cols-4 gap-1">{(["food", "coffee", "play", "other"] as const).map(k => <button key={k} onClick={() => setKind(k)} className={`min-h-[32px] rounded text-[8px] font-bold ${kind === k ? "bg-ink text-bg" : "bg-card border border-line text-mute"}`}>{k === "food" ? "Ăn" : k === "coffee" ? "Cafe" : k === "play" ? "Chơi" : "Khác"}</button>)}</div>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Tên địa điểm" className={input} />
        <div className="grid grid-cols-2 gap-1.5"><input value={address} onChange={e => setAddress(e.target.value)} placeholder="Địa chỉ" className={input} /><MoneyInput value={price} onChange={setPrice} placeholder="Khoảng giá" /></div>
        <div className="grid grid-cols-2 gap-1.5"><input type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="SĐT quán" className={input} /><input value={link} onChange={e => setLink(e.target.value)} placeholder="Link Maps" className={input} /></div>
        <input value={best} onChange={e => setBest(e.target.value)} placeholder="Hợp đi với ai/dịp" className={input} />
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="Món ngon/điểm hay" className={input} />
        <div className="flex gap-1.5"><button onClick={() => { if (!name.trim()) return; S.addPlace({ name: name.trim(), kind, note: note || null, link: link || null, address: address || null, phone: phone || null, bestFor: best || null, priceRange: price || null, rating: null }); setName(""); setAddress(""); setNote(""); setBest(""); setPrice(""); setLink(""); setPhone(""); setAdding(false); onChanged(); }} className="flex-1 min-h-[38px] bg-ink text-bg rounded text-[9px] font-bold">Lưu</button><button onClick={() => setAdding(false)} className="px-3 bg-card border border-line rounded text-[9px]">✕</button></div>
      </div>}
      {places.map(p => <div key={p.id} className="bg-bg2 border border-line rounded-lg overflow-hidden">
        <button onClick={() => setExpandedPlace(expandedPlace === p.id ? null : p.id)} className="w-full px-2 py-1.5 flex items-center justify-between text-left">
          <div className="flex-1 min-w-0"><span className="text-[10px] font-bold truncate block">{p.name}</span>{p.address && <span className="text-[9px] text-mute truncate block">{p.address}</span>}</div>
          <span className="text-[8px] text-mute shrink-0">{expandedPlace === p.id ? "▲" : "▼"}</span>
        </button>
        {expandedPlace === p.id && <div className="px-2 pb-2 space-y-0.5">
          {p.priceRange && <div className="text-[9px] text-gold">Giá: {p.priceRange}</div>}
          {p.bestFor && <div className="text-[9px] text-blue">Hợp: {p.bestFor}</div>}
          {p.note && <div className="text-[9px]">{p.note}</div>}
          <div className="flex gap-1.5 pt-1">
            <a href={S.mapsUrl(p)} target="_blank" rel="noopener noreferrer" className="px-2 py-1 bg-blue2 border border-blue/20 text-blue rounded text-[8px] font-bold">📍 Maps</a>
            {p.phone && <a href={`tel:${p.phone}`} className="px-2 py-1 bg-green2 border border-green/20 text-green rounded text-[8px] font-bold">📞 {p.phone}</a>}
            <button onClick={() => { S.deletePlace(p.id); onChanged(); }} className="text-[8px] text-mute hover:text-red ml-auto">Xóa</button>
          </div>
        </div>}
      </div>)}
    </>}
    {tab === "borrow" && <>
      {!adding ? <button onClick={() => setAdding(true)} className="w-full min-h-[36px] bg-ink text-bg rounded-lg text-[9px] font-bold">+ Them muc muon/tra</button> : <div className="bg-bg2 border border-line rounded-lg p-2 space-y-1.5">
        <div className="grid grid-cols-2 gap-1">
          <button onClick={() => setDirection("lent")} className={`min-h-[34px] rounded text-[8px] font-bold ${direction === "lent" ? "bg-ink text-bg" : "bg-card border border-line text-mute"}`}>Ai muon minh</button>
          <button onClick={() => setDirection("borrowed")} className={`min-h-[34px] rounded text-[8px] font-bold ${direction === "borrowed" ? "bg-ink text-bg" : "bg-card border border-line text-mute"}`}>Minh muon ai</button>
        </div>
        {direction === "lent" ? (
          <input value={borrower} onChange={e => setBorrower(e.target.value)} placeholder="Ai muon cua minh" className={`${input} w-full`} />
        ) : null}
        <input value={item} onChange={e => setItem(e.target.value)} placeholder={direction === "borrowed" ? "Minh muon gi?" : "Mượn gi?"} className={`${input} w-full`} />
        <label className="text-[8px] text-mute">Cần lấy lại ngày (tùy chọn)<input type="date" value={ret} onChange={e => setRet(e.target.value)} className={input} /></label>
        <div className="grid grid-cols-3 gap-1">{[0, 1, 2].map(p => <button key={p} onClick={() => setPriority(p)} className={`min-h-[32px] rounded text-[8px] font-bold ${priority === p ? "bg-ink text-bg" : "bg-card border border-line text-mute"}`}>{p === 0 ? "Không gấp" : p === 1 ? "Cần lại" : "Rất gấp"}</button>)}</div>
        <input value={bNote} onChange={e => setBNote(e.target.value)} placeholder="Ghi chú" className={input} />
        <div className="flex gap-1.5"><button onClick={() => { const finalBorrower = direction === "borrowed" ? "" : borrower.trim(); if (!item.trim() || (direction === "lent" && !finalBorrower)) return; S.addBorrow({ borrower: finalBorrower || "(minh muon)", item: item.trim(), lentDate: formatDate(new Date()), expectedReturn: ret || null, priority, direction, note: bNote || null }); setBorrower(""); setItem(""); setRet(""); setBNote(""); setAdding(false); onChanged(); }} className="flex-1 min-h-[38px] bg-ink text-bg rounded text-[9px] font-bold">Lưu</button><button onClick={() => setAdding(false)} className="px-3 bg-card border border-line rounded text-[9px]">✕</button></div>
      </div>}
      {borrows.map(b => { const left = b.expectedReturn ? daysUntil(b.expectedReturn) : null; const urgent = (b.priority || 0) >= 2 || (left !== null && left <= 0); const iBorrowed = b.direction === "borrowed"; return <div key={b.id} className={`bg-bg2 border rounded-lg p-2 ${urgent ? "border-red/50" : "border-line"}`}>
        <div className="flex gap-2"><div className="flex-1"><b className="text-[10px]">{iBorrowed ? "Minh muon" : "Ai muon"} <span className={iBorrowed ? "text-blue" : ""}>{b.borrower}</span> {b.item}</b><div className={`text-[9px] ${(b.priority || 0) >= 2 ? "text-red font-bold" : "text-mute"}`}>{(b.priority || 0) >= 2 ? "RẤT GẤP · " : ""}{left === null ? "Chưa đặt hạn trả" : left < 0 ? `Trễ ${-left} ngày` : left === 0 ? "CẦN TRẢ HÔM NAY" : `Còn ${left} ngày`}</div>{b.note && <div className="text-[9px]">{b.note}</div>}</div><button onClick={() => { S.markBorrowReturned(b.id); onChanged(); }} className="px-2 bg-green2 text-green rounded text-[8px] font-bold shrink-0">Đã trả</button></div>
        <div className="flex mt-1">{b.expectedReturn && <button onClick={() => { const d = prompt("Gia hạn tới (YYYY-MM-DD)", b.expectedReturn || ""); if (d) { S.extendBorrow(b.id, d); onChanged(); } }} className="text-blue text-[8px]">Gia hạn</button>}<button onClick={() => { S.deleteBorrow(b.id); onChanged(); }} className="text-mute text-[8px] ml-auto">Xóa</button></div>
      </div>; })}
    </>}
  </div>;
}

// ═══ BUS ROUTES — xe bus + tính sớm/vừa/trễ với kế hoạch hôm nay ═══
export function BusManager({ onChanged }: { onChanged: () => void }) {
  const [busNumber, setBusNumber] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [minutes, setMinutes] = useState(""); const [note, setNote] = useState("");
  const routes = S.getBusRoutes();
  const plansToday = S.getPlans(formatDate(new Date())).filter(p => !p.done && p.time);
  const now = new Date(); const nowHM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  return <div className="p-3 space-y-2">
    <div className="text-[10px] font-bold">Xe bus cua ban</div>
    <input value={busNumber} onChange={e => setBusNumber(e.target.value)} placeholder="So xe (VD: 152)" className={`${input} w-full`} />
    {busNumber && <div className="space-y-1.5">
      <div className="flex gap-1.5"><input value={from} onChange={e => setFrom(e.target.value)} placeholder="Tu" className={`${input} flex-1`} /><input value={to} onChange={e => setTo(e.target.value)} placeholder="Den" className={`${input} flex-1`} /></div>
      <div className="flex gap-1.5"><input value={minutes} onChange={e => setMinutes(e.target.value)} inputMode="numeric" placeholder="Phut di" className={`${input} flex-1`} /><input value={note} onChange={e => setNote(e.target.value)} placeholder="Ghi chu (ben xe...)" className={`${input} flex-1`} /></div>
    </div>}
    <button onClick={() => { if (!busNumber.trim() || !minutes) return; S.addBusRoute(busNumber.trim(), parseInt(minutes) || 0, from.trim() || null, to.trim() || null, note.trim() || null); setBusNumber(""); setFrom(""); setTo(""); setMinutes(""); setNote(""); onChanged(); }} className="w-full min-h-[38px] bg-ink text-bg rounded-lg text-[10px] font-bold">+ Them so xe</button>
    {routes.length === 0 && <div className="text-[9px] text-mute text-center py-2">Chua co so xe nao.</div>}
    {routes.map(r => (
      <div key={r.id} className="bg-bg2 border border-line rounded-lg p-2 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-black">Xe {r.busNumber}</span>
          {r.from && r.to && <span className="text-[9px] text-mute">{r.from} → {r.to}</span>}
          <span className="text-[9px] text-gold font-bold ml-auto tnum">{r.minutes} phut</span>
          <button onClick={() => { S.deleteBusRoute(r.id); onChanged(); }} className="text-[9px] text-mute hover:text-red">✕</button>
        </div>
        {r.note && <div className="text-[8px] text-mute">{r.note}</div>}
        {plansToday.length > 0 && <div className="text-[8px] font-bold text-mute">Neu di bay gio:</div>}
        {plansToday.map(p => {
          const arrive = now.getHours() * 60 + now.getMinutes() + r.minutes;
          const planMin = toMin(p.time || "99:99"); const diff = planMin - arrive;
          const label = diff > 10 ? { t: "SOM", c: "text-green" } : diff >= -5 ? { t: "VUA GIO", c: "text-gold" } : { t: `TRE ${-diff} PHUT`, c: "text-red" };
          return <div key={p.id} className="flex justify-between items-center"><span className="text-[9px] text-ink">{p.title} · {p.time}</span><span className={`text-[8px] font-bold ${label.c}`}>{label.t}</span></div>;
        })}
      </div>
    ))}
  </div>;
}

// ═══ SHOPPING ═══
export function ShoppingManager({ onChanged }: { onChanged: () => void }) {
  const [name, setName] = useState(""); const [note, setNote] = useState(""); const [amount, setAmount] = useState(""); const [recipient, setRecipient] = useState(""); const [shopRemind, setShopRemind] = useState(""); const [shopLink, setShopLink] = useState("");
  const items = S.getShoppingList();
  return <div className="p-3 space-y-2">
    <div className="text-[10px] font-bold">Do can mua</div>
    <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && name.trim()) { S.addShoppingItem(name.trim(), [note.trim(), shopLink.trim() || ""].join("|"), parseMoney(amount) || 0, recipient.trim() || null); S.setShoppingRemind(S.getShoppingList()[0].id, parseInt(shopRemind) || 0); setName(""); setNote(""); setAmount(""); setRecipient(""); setShopLink(""); setShopRemind(""); onChanged(); } }} placeholder="Ten mat hang" className={`${input} w-full`} />
    {name && <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <input value={recipient} onChange={e => setRecipient(e.target.value)} placeholder="Cho ai? (bo trong = minh)" className={`${input} flex-1`} />
        <MoneyInput value={amount} onChange={setAmount} placeholder="So tien" />
      </div>
      <input value={shopLink} onChange={e => setShopLink(e.target.value)} placeholder="Link (Shopee, GG Maps...)" className={`${input} w-full`} />
      <input value={note} onChange={e => setNote(e.target.value)} placeholder="Ghi chu" className={`${input} w-full`} />
      <div className="flex gap-1.5"><label className="text-[8px] text-mute shrink-0 self-center">Nhanxac</label><input type="number" value={shopRemind} onChange={e => setShopRemind(e.target.value)} placeholder="So ngay" min="0" className={`${input} w-16 shrink-0`} /></div>
    </div>}
    <button onClick={() => { if (!name.trim()) return; S.addShoppingItem(name.trim(), [note.trim(), shopLink.trim()].join("|"), parseMoney(amount) || 0, recipient.trim() || null); S.setShoppingRemind(S.getShoppingList()[0].id, parseInt(shopRemind) || 0); setName(""); setNote(""); setAmount(""); setRecipient(""); setShopLink(""); setShopRemind(""); onChanged(); }} className="w-full min-h-[38px] bg-ink text-bg rounded-lg text-[10px] font-bold">+ Them</button>
    {items.length === 0 && <div className="text-[9px] text-mute text-center py-2">Chua co gi can mua.</div>}
    {items.map(it => (
      <div key={it.id} className={`flex items-center gap-2 py-1 group ${it.bought ? "opacity-40" : ""}`}>
        <button onClick={() => { S.toggleShoppingItem(it.id); onChanged(); }} className={`w-5 h-5 rounded border-2 flex items-center justify-center text-[9px] shrink-0 ${it.bought ? "bg-green border-green" : "border-line"}`}>{it.bought && "✓"}</button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1"><span className={`text-[11px] ${it.bought ? "line-through" : ""}`}>{it.name}</span>{it.amount > 0 && <span className="text-[9px] text-red shrink-0">{fmtCurrency(it.amount)}</span>}</div>
          {it.recipient && <div className="text-[8px] text-mute">Cho: {it.recipient}</div>}
          {(() => { const link = it.note?.split("|")[1] || ""; const n = it.note?.split("|")[0] || ""; return <><>{link && <button onClick={() => { try { window.open(link, "_blank"); } catch {} }} className="text-[8px] text-blue underline">Mo link</button>}</><>{n && <div className="text-[8px] text-mute truncate">{n}</div>}</></>; })()}
        </div>
        <button onClick={() => { S.deleteShoppingItem(it.id); onChanged(); }} className="text-[9px] text-mute opacity-100 group-hover:text-red shrink-0">✕</button>
      </div>
    ))}
  </div>;
}

export function Top3Manager({ onChanged }: { onChanged: () => void }) {
  const today = formatDate(new Date()); const plans = S.getPlans(today).filter(p => !p.done); const top = S.getTop3(today);
  return <div className="p-3 space-y-2"><div className="text-[10px] font-bold">Top 3 hôm nay</div>{plans.length === 0 && <div className="text-[9px] text-mute">Chưa có kế hoạch.</div>}
    {plans.map(p => { const on = top.includes(p.id); return <button key={p.id} onClick={() => { let n = on ? top.filter(x => x !== p.id) : [...top, p.id]; if (n.length > 3) return; S.setTop3(today, n); onChanged(); if (!on && n.length === 3) playNotify(); }} className={`w-full min-h-[40px] px-2 rounded-lg border flex items-center gap-2 text-left ${on ? "bg-gold2 border-gold/30" : "bg-bg2 border-line"}`}><span className={`w-5 h-5 border-2 rounded-full flex items-center justify-center text-[9px] ${on ? "bg-gold border-gold text-bg" : "border-line"}`}>{on ? "✓" : ""}</span><span className="text-[10px] font-bold flex-1">{p.title}</span>{p.time && <span className="text-[9px] text-mute">{p.time}{p.endTime ? `–${p.endTime}` : ""}</span>}</button>; })}
    <div className="text-[9px] text-gold">{top.length}/3 đã chọn</div>
  </div>;
}
