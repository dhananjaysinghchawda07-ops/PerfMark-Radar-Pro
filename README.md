/* PerfMark Radar — popup styles */

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  width: 380px;
  max-height: 580px;
  background: #F5F7FA;
  color: #222222;
  font-family: "Roboto", Arial, Helvetica, sans-serif;
}

.header {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #0B1F33;
  padding: 14px 16px;
  position: sticky;
  top: 0;
  z-index: 2;
}

.logo {
  width: 28px;
  height: 28px;
  border-radius: 6px;
}

.title {
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  margin: 0;
  letter-spacing: 0.2px;
}

.content {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: 520px;
  overflow-y: auto;
}

.card {
  background: #ffffff;
  border-radius: 10px;
  padding: 14px;
  box-shadow: 0 1px 3px rgba(11, 31, 51, 0.08);
}

.section-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: #0B1F33;
  margin: 0 0 10px 0;
}

.hint {
  font-size: 11px;
  color: #6B7684;
  margin: 0 0 10px 0;
  line-height: 1.4;
}

.row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid #EEF1F5;
}

.row:last-child {
  border-bottom: none;
}

.row-stack {
  flex-direction: column;
  gap: 6px;
}

.label {
  font-size: 12px;
  color: #6B7684;
  white-space: nowrap;
}

.value {
  font-size: 13px;
  color: #222222;
  text-align: right;
  word-break: break-word;
  max-width: 240px;
}

.row-stack .value {
  text-align: left;
  max-width: 100%;
}

.button-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.lib-btn {
  background: #007BFF;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.05s ease;
}

.lib-btn:hover {
  background: #0066D6;
}

.lib-btn:active {
  transform: scale(0.98);
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  display: inline-block;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: #E6F0FF;
  color: #0B1F33;
}

.tag-muted {
  background: #EEF1F5;
  color: #6B7684;
  font-weight: 500;
}

/* Keyword Signals */
.keyword-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.keyword-group-title {
  font-size: 11px;
  font-weight: 700;
  color: #007BFF;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin: 0 0 6px 0;
}

.keyword-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.keyword-tag {
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 6px;
  background: #F5F7FA;
  color: #222222;
  border: 1px solid #E1E6EC;
}

/* Ideas for My Website */
.idea-list {
  margin: 0;
  padding: 0 0 0 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.idea-item {
  font-size: 12.5px;
  line-height: 1.4;
  color: #222222;
}

.status {
  text-align: center;
  font-size: 11px;
  color: #6B7684;
  margin: 0;
}

/* Screenshot section — visually separate from Ad Libraries */
.screenshot-card {
  border: 1px solid #DCEBFF;
}

.capture-mode-row {
  display: flex;
  gap: 16px;
  margin-bottom: 10px;
}

.mode-label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #222222;
  cursor: pointer;
}

.beta-tag {
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  background: #EEF1F5;
  color: #6B7684;
  padding: 1px 5px;
  border-radius: 4px;
}

.action-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-bottom: 8px;
}

.action-btn {
  background: #EEF1F5;
  color: #0B1F33;
  border: none;
  border-radius: 8px;
  padding: 9px 4px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.05s ease;
}

.action-btn:hover:not(:disabled) {
  background: #E1E6EC;
}

.action-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.primary-btn {
  background: #007BFF;
  color: #ffffff;
}

.primary-btn:hover:not(:disabled) {
  background: #0066D6;
}

.share-menu {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 10px;
}

.share-menu.hidden {
  display: none;
}

.share-btn {
  background: #ffffff;
  border: 1px solid #DCEBFF;
  color: #0B1F33;
  border-radius: 8px;
  padding: 8px 4px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.share-btn:hover {
  background: #F5F7FA;
}

.screenshot-preview-wrap {
  margin-top: 6px;
  border: 1px solid #EEF1F5;
  border-radius: 8px;
  overflow: hidden;
}

.screenshot-preview-wrap.hidden {
  display: none;
}

.screenshot-preview {
  display: block;
  width: 100%;
  max-height: 160px;
  object-fit: cover;
  object-position: top;
  background: #F5F7FA;
}

.screenshot-summary {
  padding: 8px 10px;
  font-size: 11px;
  line-height: 1.5;
  color: #222222;
  background: #ffffff;
  border-top: 1px solid #EEF1F5;
}

.screenshot-summary strong {
  color: #0B1F33;
}
