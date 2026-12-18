"use client";
import { useEffect, useState, useRef } from "react";
import {
  ScanLine,
  ContactRound,
  History,
  Download,
  Sparkles,
  Link2,
  Clipboard,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  Plus,
  X,
  Trash2,
  ExternalLink,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  ChevronRight,
} from "lucide-react";
import { cleanLink, Sheet } from "./forms";
import { predict, unlock, storage, Vault, Pair } from "./local";
type Session = Awaited<ReturnType<typeof unlock>>;
type Install = Event & { prompt: () => Promise<void> };
const tabs = ["Сканер", "Мои данные", "История"];
const steps = [
  [
    "Вставьте ссылку",
    "Вставьте ссылку на Google Форму и нажмите «Сканировать».",
  ],
  ["ИИ заполнит поля", "ИИ сопоставит вопросы с данными из вашего профиля."],
  [
    "Проверьте и отправьте",
    "Дополните ответы вручную и отправьте форму в Google.",
  ],
];
export default function Home() {
  const [visible, showPassword] = useState(false);
  const [tab, t] = useState(0),
    [link, L] = useState(""),
    [session, S] = useState<Session | null>(null),
    [draft, D] = useState<Pair[]>([]),
    [exists, E] = useState(false),
    [password, P] = useState(""),
    [busy, B] = useState(false),
    [error, err] = useState(""),
    [modal, M] = useState(""),
    [install, I] = useState<Install | null>(null),
    [sheet, F] = useState<Sheet | null>(null),
    [answers, A] = useState<string[]>([]),
    [saved, V] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    E(!!localStorage.getItem(storage));
    const capture = (event: Event) => {
      event.preventDefault();
      I(event as Install);
    };
    window.addEventListener("beforeinstallprompt", capture);
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    return () => window.removeEventListener("beforeinstallprompt", capture);
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  function reset() {
    S(null);
    D([]);
    A([]);
    F(null);
    P("");
    showPassword(false);
    L("");
    err("");
    V(false);
    M("");
  }
  useEffect(() => {
    if (!session && !sheet) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(reset, 300000);
    };
    arm();
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, [session, sheet]);
  function go(n: number) {
    if (busy) return;
    t(n);
    window.scrollTo(0, 0);
    err("");
    V(false);
    P("");
    showPassword(false);
    M("");
    if (session) D(session.vault.pairs);
  }
  async function enter() {
    B(true);
    err("");
    try {
      const s = await unlock(password);
      S(s);
      D(s.vault.pairs);
      E(true);
      P("");
      showPassword(false);
      if (sheet)
        A(sheet.fields.map((f, i) => answers[i] || predict(f, s.vault.pairs)));
    } catch {
      err(
        exists
          ? "Неверный пароль или хранилище недоступно."
          : "Не удалось создать хранилище. Проверьте доступ к памяти браузера и HTTPS.",
      );
    } finally {
      B(false);
    }
  }
  async function save(vault: Vault, notify = false) {
    if (!session) return;
    B(true);
    err("");
    try {
      await session.save(vault);
      S({ ...session, vault });
      if (notify) {
        V(true);
        D(vault.pairs);
        if (sheet)
          A(sheet.fields.map((f, i) => answers[i] || predict(f, vault.pairs)));
      }
    } catch {
      err("Не удалось сохранить данные на устройстве.");
    } finally {
      B(false);
    }
  }
  async function scan(raw: string) {
    const url = cleanLink(raw);
    if (!url) {
      err(
        "Вставьте ссылку на публичную Google Форму: docs.google.com/forms/…/viewform или forms.gle/…",
      );
      return;
    }
    go(0);
    L(url);
    F(null);
    B(true);
    try {
      const r = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: url,
      });
      if (!r.ok) throw Error();
      const form: Sheet = await r.json();
      F(form);
      window.scrollTo(0, 0);
      A(form.fields.map((f) => predict(f, session?.vault.pairs || [])));
      if (session)
        await save({
          ...session.vault,
          history: [
            {
              title: form.title,
              url: form.url,
              date: new Date().toLocaleDateString("ru"),
            },
            ...session.vault.history.filter((x) => x.url !== form.url),
          ].slice(0, 30),
        });
    } catch {
      err(
        "Не удалось прочитать форму. Проверьте ссылку и доступ без входа в Google. Закрытые формы не поддерживаются.",
      );
    } finally {
      B(false);
    }
  }
  const notice = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  const changed = (i: number, k: number, value: string) => {
    V(false);
    D(
      draft.map((p, j) =>
        j !== i ? p : k === 0 ? [value, p[1]] : [p[0], value],
      ),
    );
  };
  function openForm() {
    if (!sheet) return;
    const url = new URL(sheet.url);
    url.searchParams.set("usp", "pp_url");
    sheet.fields.forEach((f, i) => {
      if (!f.manual && answers[i])
        url.searchParams.append("entry." + f.id, answers[i]);
    });
    window.open(url.href, "_blank", "noopener,noreferrer");
    M("");
  }
  return (
    <>
      <header>
        <div className="bar">
          <button className="brand" onClick={() => go(0)}>
            <span>
              <Check size={22} strokeWidth={3.6} />
            </span>
            Formly
          </button>
          <nav>
            {[ScanLine, ContactRound, History].map((Icon, i) => (
              <button
                key={i}
                className={tab === i ? "active" : ""}
                onClick={() => go(i)}
              >
                <Icon size={19} />
                {tabs[i]}
              </button>
            ))}
          </nav>
          <button
            className="install"
            onClick={() => {
              if (install) {
                install.prompt();
                I(null);
              } else M("Установка на Android");
            }}
          >
            <Download size={17} />
            Установить
          </button>
        </div>
      </header>
      <main>
        {tab === 0 && !sheet ? (
          <>
            <section className="hero">
              <svg
                aria-hidden="true"
                className="waves"
                viewBox="0 0 1080 450"
                preserveAspectRatio="none"
              >
                {Array.from({ length: 18 }, (_, i) => (
                  <path
                    key={i}
                    d={`M ${130 + i * 18} 500 C ${570 + i * 6} 210 ${530 + i * 20} ${430 - i * 9} ${815 + i * 11} -60`}
                  />
                ))}
              </svg>
              <div className="art" />
              <div className="tag">
                <Sparkles size={16} fill="currentColor" />
                Локальный ИИ
              </div>
              <h1>
                Автозаполнение
                <br />
                <em>Google Форм</em>
              </h1>
              <p>
                Вставьте ссылку на форму, и ИИ заполнит поля данными из{" "}
                <button className="inlineLink" onClick={() => go(1)}>
                  вашего профиля
                </button>
                .
              </p>
              <form
                className="scan"
                onSubmit={(e) => {
                  e.preventDefault();
                  scan(link);
                }}
              >
                <div className="link">
                  <Link2 size={23} />
                  <input
                    ref={input}
                    aria-label="Ссылка на Google Форму"
                    inputMode="url"
                    autoComplete="off"
                    value={link}
                    placeholder="Ссылка на Google Форму"
                    onChange={(e) => {
                      L(e.target.value);
                      err("");
                    }}
                  />
                  <button
                    title={link ? "Очистить" : "Вставить из буфера"}
                    type="button"
                    onClick={async () => {
                      err("");
                      if (link) L("");
                      else
                        try {
                          const value = await navigator.clipboard.readText();
                          if (!value) throw Error();
                          L(value);
                        } catch {
                          err(
                            "Нажмите и удерживайте поле ссылки, затем выберите «Вставить».",
                          );
                          input.current?.focus();
                        }
                    }}
                  >
                    {link ? (
                      <X size={20} />
                    ) : (
                      <>
                        <Clipboard size={17} />
                        <span>Вставить</span>
                      </>
                    )}
                  </button>
                </div>
                <button className="primary" disabled={busy}>
                  {busy ? (
                    <LoaderCircle className="spin" />
                  ) : (
                    <ScanLine size={21} />
                  )}
                  {busy ? "Сканируем…" : "Сканировать"}
                </button>
              </form>
              {notice}
            </section>
            <h2>Как это работает</h2>
            <div className="steps">
              {steps.map((_, i) => (
                <article key={i}>
                  <div className="stepIcon">
                    <span aria-hidden="true" />
                  </div>
                  <b>Шаг {i + 1}</b>
                  <h3>{steps[i][0]}</h3>
                  <p>{steps[i][1]}</p>
                </article>
              ))}
            </div>
          </>
        ) : tab === 0 && sheet ? (
          <section className="panel">
            <button
              className="text"
              onClick={() => {
                F(null);
                A([]);
                err("");
              }}
            >
              <ArrowLeft size={18} />К сканеру
            </button>
            <h2>{sheet.title}</h2>
            <div className="progressRow">
              <strong>
                Заполнено: {answers.filter(Boolean).length} из{" "}
                {sheet.fields.length}
              </strong>
              <progress
                value={answers.filter(Boolean).length}
                max={sheet.fields.length}
              />
            </div>
            <p>
              Проверьте ответы. Пустые поля можно заполнить здесь или в Google.
            </p>
            <button className="text" onClick={() => go(1)}>
              {!session && exists ? "Разблокировать профиль" : "Мои данные"}
              <ChevronRight size={18} />
            </button>
            {sheet.fields.map((f, i) => {
              const update = (v: string) =>
                A(answers.map((a, j) => (i === j ? v : a)));
              return (
                <label key={i} className={answers[i] ? "complete" : "pending"}>
                  {f.label}
                  {f.required ? " *" : ""}
                  {f.manual ? (
                    <p>Заполните в Google Формах</p>
                  ) : f.choices.length ? (
                    <select
                      value={answers[i]}
                      onChange={(e) => update(e.target.value)}
                    >
                      <option value="">Не выбрано</option>
                      {f.choices.map((v, j) => (
                        <option key={j}>{v}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      autoComplete="off"
                      value={answers[i]}
                      placeholder="Введите ответ"
                      onChange={(e) => update(e.target.value)}
                    />
                  )}
                </label>
              );
            })}
            {notice}
            <button
              className="primary"
              onClick={() => M("Открыть Google Форму?")}
            >
              Перейти в Google
              <ExternalLink size={18} />
            </button>
          </section>
        ) : (
          <section className="panel">
            <div className="row">
              <h2>
                <span className="panelIcon">
                  {tab === 1 ? <ContactRound /> : <History />}
                </span>
                {tabs[tab]}
              </h2>
              {session && (
                <button className="text" onClick={reset}>
                  <LockKeyhole size={16} />
                  Заблокировать
                </button>
              )}
            </div>
            {!session ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  enter();
                }}
              >
                <p>
                  {exists
                    ? "Введите пароль, чтобы открыть данные и историю на этом устройстве."
                    : "Создайте пароль для профиля и истории форм. Они хранятся в зашифрованном виде только в этом браузере. Восстановить забытый пароль нельзя."}
                </p>
                <label>
                  {exists ? "Пароль" : "Новый пароль"}
                  <span className="secret">
                    {" "}
                    <input
                      type={visible ? "text" : "password"}
                      autoComplete="off"
                      required
                      minLength={8}
                      placeholder="Минимум 8 символов"
                      value={password}
                      onChange={(e) => P(e.target.value)}
                    />
                    <button
                      type="button"
                      aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
                      onClick={() => showPassword(!visible)}
                    >
                      {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </span>
                </label>
                <button className="primary" disabled={busy}>
                  <LockKeyhole size={18} />
                  {exists ? "Разблокировать" : "Создать профиль"}
                </button>
                {exists && (
                  <button
                    type="button"
                    className="text danger"
                    onClick={() => M("Удалить все данные?")}
                  >
                    Сбросить профиль
                  </button>
                )}
              </form>
            ) : tab === 1 ? (
              <form
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  save(
                    {
                      ...session.vault,
                      pairs: draft.map(([a, b]) => [a.trim(), b.trim()]),
                    },
                    true,
                  );
                }}
              >
                <p>
                  Заполните только нужные поля. Для дополнительных данных
                  укажите вопрос так, как он звучит в форме. Не сохраняйте
                  пароли и платёжные данные.
                </p>
                <div className="pairHead">
                  <span>Поле</span>
                  <span>Ваши данные</span>
                </div>
                {draft.map(([a, b], i) => (
                  <div className="pair" key={i}>
                    <input
                      aria-label="Название поля"
                      required
                      pattern=".*\S.*"
                      value={a}
                      placeholder="Название поля"
                      onChange={(e) => changed(i, 0, e.target.value)}
                    />
                    <input
                      aria-label={a || "Значение"}
                      placeholder="Значение"
                      value={b}
                      onChange={(e) => changed(i, 1, e.target.value)}
                    />
                    <button
                      type="button"
                      title="Удалить поле"
                      onClick={() => {
                        D(draft.filter((_, j) => j !== i));
                        V(false);
                      }}
                    >
                      <X size={18} />
                    </button>
                  </div>
                ))}
                <button
                  className="text"
                  type="button"
                  onClick={() => {
                    D([...draft, ["", ""]]);
                    V(false);
                  }}
                >
                  <Plus size={18} />
                  Добавить поле
                </button>
                <div className="row">
                  <button className="primary" disabled={busy}>
                    {saved ? "Сохранено ✓" : "Сохранить"}
                  </button>
                  <button className="text" type="button" onClick={() => go(0)}>
                    К сканеру
                    <ArrowRight size={17} />
                  </button>
                </div>
                <button
                  type="button"
                  className="text danger"
                  onClick={() => M("Удалить все данные?")}
                >
                  Удалить профиль и историю
                </button>
              </form>
            ) : (
              <>
                <p>
                  Последние 30 форм, открытых при разблокированном профиле.
                  Ответы не сохраняются.
                </p>
                {session.vault.history.length ? (
                  <>
                    {session.vault.history.map((h) => (
                      <button
                        className="record"
                        key={h.url}
                        onClick={() => scan(h.url)}
                      >
                        <History size={18} />
                        {h.title}
                        <small>{h.date}</small>
                        <ChevronRight size={17} />
                      </button>
                    ))}
                    <button
                      className="text danger"
                      onClick={() => save({ ...session.vault, history: [] })}
                    >
                      <Trash2 size={16} />
                      Очистить историю
                    </button>
                  </>
                ) : (
                  <button className="text" onClick={() => go(0)}>
                    Сканировать первую форму <ArrowRight size={16} />
                  </button>
                )}
              </>
            )}
            {notice}
          </section>
        )}
        <button className="privacy" onClick={() => M("Как защищены данные")}>
          <ShieldCheck size={19} />
          Данные профиля хранятся только на этом устройстве{" "}
          <ChevronRight size={15} />
        </button>
      </main>
      <dialog ref={dialog} onClose={() => M("")}>
        <button className="close" aria-label="Закрыть" onClick={() => M("")}>
          <X />
        </button>
        <h3>{modal}</h3>
        {modal === "Установка на Android" ? (
          <p>
            Откройте сайт в Chrome на Android. Нажмите ⋮ → «Добавить на главный
            экран» → «Установить» или «Создать ярлык». Для сканирования нужен
            интернет.
          </p>
        ) : modal === "Удалить все данные?" ? (
          <>
            <p>
              Профиль и история в этом браузере будут удалены без возможности
              восстановления.
            </p>
            <button
              className="primary"
              onClick={() => {
                localStorage.removeItem(storage);
                reset();
                E(false);
              }}
            >
              Удалить навсегда
            </button>
          </>
        ) : modal === "Открыть Google Форму?" ? (
          <>
            <p>
              Все непустые ответы будут переданы Google в адресе формы и могут
              остаться в истории браузера. Google может сохранить черновик.
              Проверьте получателя и ответы перед отправкой. Отправить форму
              можете только вы.
            </p>
            <button className="primary" onClick={openForm}>
              Открыть в Google
              <ExternalLink size={17} />
            </button>
          </>
        ) : (
          <p>
            Добавьте ответы в разделе «Мои данные». Профиль и история
            зашифрованы AES-GCM с вашим паролем. Через 5 минут бездействия
            профиль блокируется. При очистке данных сайта профиль удаляется.
            <br />
            <br />
            Для чтения публичных вопросов сервер получает ссылку без параметров.
            Локальная модель сопоставляет вопросы с данными без облачного ИИ.
            Выбранные ответы передаются Google через ссылку только при переходе
            к форме и могут остаться в истории браузера.
          </p>
        )}
      </dialog>
    </>
  );
}
