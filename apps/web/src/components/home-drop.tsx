'use client';

import { HoverRows } from './hover-rows';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Upload, ArrowUpRight, X } from 'lucide-react';
import { FileDropzone } from '@kitolune/ui';
import {
  readLocalSessions,
  saveLocalSession,
  deleteLocalSession,
  type LocalSession,
} from '@kitolune/local-storage';
import {
  identifyFile,
  suggestedToolIds,
  validateIntake,
  type FileKind,
} from '@/lib/file-discovery';
import {
  rememberFiles,
  stageWorkspaceFiles,
  recentSnapshot,
  serverRecentSnapshot,
  subscribeRecent,
  forgetRecent,
} from '@/lib/workspace-files';
import type { CatalogueTool } from './tool-catalogue';
import { isAvailable } from '@/lib/tool-groups';

export function HomeDrop({
  tools,
  sessionsOnly = false,
  featured,
  intro,
  besideRecent,
  afterRecent,
}: {
  tools: CatalogueTool[];
  sessionsOnly?: boolean;
  featured?: ReactNode;
  intro?: ReactNode;
  besideRecent?: ReactNode;
  afterRecent?: ReactNode;
}) {
  const router = useRouter();
  const recent = useSyncExternalStore(subscribeRecent, recentSnapshot, serverRecentSnapshot);
  const [selected, setSelected] = useState<LocalSession | null>(null);
  const [kinds, setKinds] = useState<FileKind[]>([]);
  const [saved, setSaved] = useState<LocalSession[]>([]);
  const [message, setMessage] = useState('PDF, images, text, data, archives, or another format.');
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    let active = true;
    void readLocalSessions()
      .then((sessions) => {
        if (active) setSaved(sessions);
      })
      .catch(() => {
        if (active) {
          setStorageError(true);
          setError(
            'Saved sessions are unavailable in this browser. You can still work without saving.',
          );
        }
      });
    return () => {
      active = false;
      generation.current += 1;
    };
  }, []);

  async function choose(files: File[], existing?: LocalSession) {
    const ticket = ++generation.current;
    setError('');
    setBusy(true);
    try {
      validateIntake(files);
      const detected = await Promise.all(files.map(identifyFile));
      if (ticket !== generation.current) return;
      setSelected(existing ?? rememberFiles(files, '/'));
      setKinds(detected);
      setMessage(
        `${files.length} ${files.length === 1 ? 'file' : 'files'} selected · ${[...new Set(detected)].join(', ')}. Choose what to do next.`,
      );
    } catch (caught) {
      if (ticket === generation.current)
        setError(caught instanceof Error ? caught.message : 'These files could not be read.');
    } finally {
      if (ticket === generation.current) setBusy(false);
    }
  }
  const suggested = suggestedToolIds(kinds).flatMap((id) => {
    const tool = tools.find((tool) => tool.id === id && isAvailable(tool));
    return tool ? [tool] : [];
  });
  const entries = [
    ...saved,
    ...recent.filter((entry) => !saved.some((item) => item.id === entry.id)),
  ];
  const recentTools = [...new Set(entries.map((entry) => entry.route))].flatMap((route) => {
    const tool = tools.find(
      (tool) => tool.route.replace(/\/$/, '') === route.replace(/\/$/, '') && isAvailable(tool),
    );
    return tool ? [tool] : [];
  });
  return (
    <div className="home-intake">
      <div className={intro ? 'home-start' : undefined}>
        {intro}
        {!sessionsOnly || selected ? (
          <div className="home-drop-panel" id="drop-anything">
            <FileDropzone
              label="Drop anything"
              description="Or choose files. Nothing is uploaded."
              icon={<Upload size={24} strokeWidth={1.6} />}
              accept="*/*"
              multiple
              disabled={busy}
              onFiles={(files) => {
                void choose(files);
              }}
            />
            <p className="home-drop-status" role="status">
              {busy ? 'Identifying files on this device…' : message}
            </p>
            {selected ? (
              <div className="intake-selection">
                <ul className="intake-files">
                  {selected.files.map((file, index) => (
                    <li key={index}>
                      {file.name}{' '}
                      <span>
                        {kinds[index]} · {(file.size / 1024).toFixed(1)} KiB
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="intake-note">
                  Suggested from file headers. Each tool checks the full file before processing.
                </p>
                <div className="intake-suggestions" aria-label="Suggested tools">
                  {suggested.map((tool) => (
                    <button
                      type="button"
                      key={tool.id}
                      disabled={busy}
                      onClick={() => {
                        stageWorkspaceFiles(selected.files, tool.route);
                        router.push(tool.route);
                      }}
                    >
                      {tool.title}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                {!suggested.length ? (
                  <p>No compatible tool is available yet. Your files have not been changed.</p>
                ) : null}
                <div className="local-save-control">
                  <button
                    type="button"
                    disabled={busy || saved.some((entry) => entry.id === selected.id)}
                    onClick={() => {
                      setBusy(true);
                      void saveLocalSession(selected)
                        .then(() => readLocalSessions())
                        .then((sessions) => {
                          setSaved(sessions);
                          setMessage('Session saved on this device.');
                        })
                        .catch((caught: unknown) =>
                          setError(
                            caught instanceof Error ? caught.message : 'Could not save locally.',
                          ),
                        )
                        .finally(() => setBusy(false));
                    }}
                  >
                    Save session on this device
                  </button>
                  <span>
                    Stores these original files in this browser until deleted. Not encrypted by
                    Kitolune.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      setKinds([]);
                      setMessage('Selection cleared. Saved sessions are unchanged.');
                    }}
                  >
                    Clear selection
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {featured}
      <div className={besideRecent ? 'local-workspace-row' : undefined}>
        <section className="recent-sessions" aria-labelledby="recent-heading">
          <div className="section-heading">
            <h2 id="recent-heading">Recent files & saved sessions</h2>
            {saved.length || storageError ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void deleteLocalSession()
                    .then(() => {
                      setSaved([]);
                      setStorageError(false);
                    })
                    .catch(() => setError('Saved sessions could not be cleared.'))
                    .finally(() => setBusy(false));
                }}
              >
                Delete all saved sessions
              </button>
            ) : null}
          </div>
          <p className="intake-note">
            Recent files disappear when this tab reloads. Save a session to reopen its original
            files later on this device. Browser storage may be cleared by the browser.
          </p>
          {!entries.length ? (
            <p className="session-empty">
              No recent files yet. Drop a file above or open one in a tool.
            </p>
          ) : (
            <HoverRows>
              {' '}
              <ul className="session-list">
                {entries.map((entry) => (
                  <li data-hover-row key={entry.id}>
                    <button
                      type="button"
                      className="session-restore"
                      disabled={busy}
                      onClick={() => {
                        void choose(entry.files, entry);
                      }}
                    >
                      <strong>
                        {entry.files[0]?.name}
                        {entry.files.length > 1 ? ` + ${entry.files.length - 1}` : ''}
                      </strong>
                      <span>
                        {saved.some((item) => item.id === entry.id)
                          ? 'Saved on device'
                          : 'This tab only'}{' '}
                        ·{' '}
                        <time dateTime={new Date(entry.createdAt).toISOString()}>
                          {new Date(entry.createdAt).toLocaleString()}
                        </time>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="session-forget"
                      disabled={busy}
                      aria-label={`Forget session ${entry.files[0]?.name}`}
                      onClick={() => {
                        setBusy(true);
                        void deleteLocalSession(entry.id)
                          .then(() => {
                            setSaved((items) => items.filter((item) => item.id !== entry.id));
                            forgetRecent(entry.id);
                            if (selected?.id === entry.id) {
                              setSelected(null);
                              setKinds([]);
                            }
                          })
                          .catch(() => setError('This session could not be deleted.'))
                          .finally(() => setBusy(false));
                      }}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </HoverRows>
          )}
          {recentTools.length ? (
            <div className="recent-tool-chips">
              <span>From recent sessions</span>
              {recentTools.map((tool) => (
                <a key={tool.id} href={tool.route}>
                  {tool.title}
                </a>
              ))}
            </div>
          ) : null}
        </section>
        {besideRecent}
      </div>
      {afterRecent}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
