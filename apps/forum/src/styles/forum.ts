import { brandCSS } from "@repo/styles";

export const forumCSS = `${brandCSS}

.forum-list {
  display: grid;
  gap: var(--vs-m, 1rem);
  align-items: start;
}

.forum-card h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: var(--fw-semibold, 600);
}

.forum-card p {
  margin: var(--pad-xs, 0.25rem) 0 0;
  font-size: 0.875rem;
  color: var(--ink-soft);
}

.thread-list {
  display: grid;
  gap: var(--vs-s, 0.5rem);
}

.thread-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--vs-m, 1rem);
  padding: var(--vs-s, 0.5rem) 0;
  border-block-end: 1px solid var(--rule);
}

.thread-row a {
  color: var(--ink);
  text-decoration: none;
  font-weight: var(--fw-medium, 500);
}

.thread-row a:hover { color: var(--color-rust); }

.thread-meta {
  font-size: 0.8125rem;
  color: var(--ink-soft);
  white-space: nowrap;
}

.post-list {
  display: grid;
  gap: var(--vs-m, 1rem);
}

.post-card {

}

.post-header {
  display: flex;
  align-items: center;
  gap: var(--vs-s, 0.5rem);
  margin-block-end: var(--vs-s, 0.5rem);
  padding-block-end: var(--vs-s, 0.5rem);
  border-block-end: 1px solid var(--rule);
}

.post-author {
  font-weight: var(--fw-semibold, 600);
  color: var(--ink);
}

.post-time {
  font-size: 0.8125rem;
  color: var(--ink-soft);
}

.post-body {
  line-height: 1.6;
}

.post-body p { margin: 0 0 var(--vs-s, 0.5rem); }

.load-more {
  margin-block-start: var(--vs-m, 1rem);
}

.loading {
  color: var(--ink-soft);
  font-size: 0.875rem;
}

.reaction-bar {
  display: inline-flex;
  gap: var(--pad-xs, 0.25rem);
  flex-wrap: wrap;
  margin-block-start: var(--vs-s, 0.5rem);
  padding-block-start: var(--vs-s, 0.5rem);
  border-block-start: 1px solid var(--rule);
}

.reaction-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--pad-xs, 0.25rem);
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: 999px;
  padding: 2px var(--pad-s, 0.5rem);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  color: var(--ink-soft);
  line-height: 1.4;
}

.reaction-btn:hover,
.reaction-btn:focus-visible {
  border-color: var(--color-rust);
  color: var(--ink);
}

.reaction-btn.is-active {
  background: oklch(0.55 0.16 50 / 0.15);
  border-color: var(--color-rust);
  color: var(--color-rust);
}

.reaction-count {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  min-inline-size: 1.2em;
  text-align: center;
}

.notification-list {
  display: grid;
  gap: var(--vs-s, 0.5rem);
}

.notification-card {
  display: grid;
  gap: var(--pad-xs, 0.25rem);
  padding: var(--vs-s, 0.5rem) var(--vs-m, 1rem);

}

.notification-card.is-unread {
  border-inline-start: 3px solid var(--color-rust);
}

.notification-message {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink);
  line-height: 1.45;
}

.notification-message a {
  color: var(--ink);
  text-decoration-color: var(--color-rust);
  text-underline-offset: 0.15em;
}

.notification-message a:hover {
  color: var(--color-rust);
}

.notification-time {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
}

.notification-empty {
  color: var(--ink-soft);
  font-size: 0.875rem;
}

.search-ui {
  overflow: hidden;

}

.search-field {
  padding: var(--vs-m, 1rem) var(--vs-m, 1rem) 0;
}

.search-field input[type="search"] {
  display: block;
  width: 100%;
  padding: var(--pad-s, 0.5rem) var(--pad-m, 0.75rem);
  font: inherit;
  font-size: 1rem;
  border: 1px solid var(--rule);
  border-radius: var(--radius-card, 6px);
  background: var(--surface);
  color: var(--ink);
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
  box-sizing: border-box;
}

.search-field input[type="search"]:focus {
  border-color: var(--color-rust);
  box-shadow: var(--focus-ring);
}

.search-field input[type="search"]::placeholder {
  color: var(--ink-faint);
}

.search-results {
  padding: var(--vs-s, 0.5rem) var(--vs-m, 1rem);
  display: flex;
  flex-direction: column;
  gap: var(--vs-s, 0.5rem);
}

.search-section h3 {
  margin: 0 0 var(--vs-s, 0.5rem);
  font-size: 0.9375rem;
  color: var(--ink-soft);
  font-weight: var(--fw-medium, 500);
}

.search-result-item {
  display: grid;
  gap: var(--pad-xs, 0.25rem);
  padding: var(--vs-s, 0.5rem) 0;
}

.search-result-item + .search-result-item {
  border-block-start: 1px solid var(--rule);
}

.search-result-title {
  font-size: 0.9375rem;
  font-weight: var(--fw-medium, 500);
}

.search-result-title a {
  color: var(--ink);
  text-decoration: none;
}

.search-result-title a:hover {
  color: var(--color-rust);
}

.search-result-excerpt {
  font-size: 0.8125rem;
  color: var(--ink-soft);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.search-result-meta {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
}

.search-empty {
  color: var(--ink-soft);
  font-size: 0.875rem;
}

.search-error {
  color: var(--color-error);
  font-size: 0.875rem;
}

.reply-form {
  margin-block-start: var(--vs-l, 2rem);

}

.reply-form h3 {
  margin: 0 0 var(--vs-s, 0.5rem);
  font-size: 1rem;
}

.reply-form textarea {
  min-block-size: 6rem;
}

.lexical-editor {
  min-block-size: 8rem;
  padding: var(--pad-s, 0.5rem);
  border: 1px solid var(--rule);
  border-radius: var(--radius-card, 6px);
  background: var(--surface);
  font: inherit;
  line-height: 1.6;
  outline: none;
  cursor: text;
  transition: border-color 0.15s;
}

.lexical-editor:focus-within {
  border-color: var(--color-rust);
  box-shadow: var(--focus-ring);
}

.lexical-editor p {
  margin: 0 0 var(--pad-xs, 0.25rem);
}

.lexical-editor p:last-child { margin-block-end: 0; }

.lexical-bold { font-weight: var(--fw-bold, 700); }

.lexical-italic { font-style: italic; }

.lexical-strikethrough { text-decoration: line-through; }

.lexical-code {
  font-family: var(--font-mono, monospace);
  background: oklch(0.95 0.02 50 / 0.5);
  padding: 1px 3px;
  border-radius: 3px;
  font-size: 0.875em;
}

.lexical-paragraph {
  margin: 0 0 var(--pad-xs, 0.25rem);
}

.lexical-toolbar {
  display: flex;
  gap: 2px;
  margin-block-end: var(--pad-xs, 0.25rem);
  padding: var(--pad-xs, 0.25rem);
  border: 1px solid var(--rule);
  border-radius: var(--radius-card, 6px) var(--radius-card, 6px) 0 0;
  border-block-end: none;
  background: oklch(0.97 0.01 50 / 0.5);
}

.lexical-tb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-inline-size: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: var(--fw-semibold, 600);
  cursor: pointer;
  color: var(--ink-soft);
  transition: background 0.1s, color 0.1s;
}

.lexical-tb-btn:hover {
  background: var(--surface);
  border-color: var(--rule);
  color: var(--ink);
}

.lexical-tb-btn:active {
  background: oklch(0.55 0.16 50 / 0.1);
  color: var(--color-rust);
}

.thread-actions {
  display: flex;
  gap: var(--vs-s, 0.5rem);
  flex-wrap: wrap;
  margin-block-start: var(--vs-m, 1rem);
  padding-block-start: var(--vs-m, 1rem);
  border-block-start: 1px solid var(--rule);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--pad-xs, 0.25rem);
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: var(--radius-card, 6px);
  padding: var(--pad-xs, 0.25rem) var(--pad-s, 0.5rem);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  color: var(--ink-soft);
  transition: color 0.15s, border-color 0.15s;
}

.action-btn:hover,
.action-btn:focus-visible {
  border-color: var(--color-rust);
  color: var(--ink);
}

.action-btn.is-active {
  background: oklch(0.55 0.16 50 / 0.15);
  border-color: var(--color-rust);
  color: var(--color-rust);
}

.action-btn.danger {
  color: var(--color-error, #b00);
}

.action-btn.danger:hover {
  border-color: var(--color-error, #b00);
}

.action-btn[disabled] {
  opacity: 0.5;
  cursor: not-allowed;
}

.post-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--vs-s, 0.5rem);
  margin-block-start: var(--vs-s, 0.5rem);
  padding-block-start: var(--vs-s, 0.5rem);
  border-block-start: 1px solid var(--rule);
}

.post-actions {
  display: flex;
  gap: var(--pad-xs, 0.25rem);
}

.settings-form {
  display: grid;
  gap: var(--vs-m, 1rem);
  max-inline-size: 32rem;
}

.settings-form .field-group {
  display: grid;
  gap: var(--pad-xs, 0.25rem);
}

.settings-form label {
  font-weight: var(--fw-medium, 500);
  font-size: 0.875rem;
  color: var(--ink);
}

.settings-form .status {
  margin: 0;
}

.notifications-page {
  display: grid;
  gap: var(--vs-m, 1rem);
}

.thread-badges {
  display: inline-flex;
  gap: var(--pad-xs, 0.25rem);
  margin-inline-start: var(--pad-s, 0.5rem);
}

.thread-badge {
  display: inline-block;
  font-size: 0.6875rem;
  font-family: var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 1px var(--pad-xs, 0.25rem);
  border-radius: 3px;
  line-height: 1.4;
}

.thread-badge.locked {
  background: oklch(0.9 0.05 50 / 0.3);
  color: var(--color-rust);
}

.thread-badge.pinned {
  background: oklch(0.9 0.05 150 / 0.3);
  color: oklch(0.35 0.12 150);
}

.locked-banner {
  display: flex;
  align-items: center;
  gap: var(--vs-s, 0.5rem);
  padding: var(--vs-s, 0.5rem) var(--vs-m, 1rem);
  background: oklch(0.9 0.05 50 / 0.2);
  border: 1px solid oklch(0.8 0.08 50 / 0.3);
  border-radius: var(--radius-card, 6px);
  font-size: 0.875rem;
  color: var(--ink-soft);
}

.notif-badge {
  display: inline-flex;
  align-items: center;
  position: relative;
}

.notif-link {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
  color: var(--ink-soft);
  font-size: 0.9375rem;
}

.notif-link:hover { color: var(--ink); }

.notif-count {
  position: absolute;
  top: -6px;
  right: -8px;
  min-inline-size: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-rust);
  color: #fff;
  font-size: 0.625rem;
  font-weight: var(--fw-semibold, 600);
  font-family: var(--font-mono);
  border-radius: 999px;
  padding: 0 3px;
  line-height: 1;
  pointer-events: none;
}

.notif-count[data-text="0"] {
  display: none;
}

.archived-notice {
  padding: var(--vs-m, 1rem);
  background: oklch(0.95 0.02 50 / 0.3);
  border: 1px solid var(--rule);
  border-radius: var(--radius-card, 6px);
  text-align: center;
  color: var(--ink-soft);
  font-size: 0.875rem;
}
`;
