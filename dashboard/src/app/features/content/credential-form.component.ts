import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { SelectFieldComponent, type SelectOptionValue } from '../../shared/select-field.component';
import {
  CREDENTIAL_TAB_LABELS,
  CREDENTIAL_TABS,
  type CredentialPayload,
  type CredentialTabKey
} from '../../core/models/credential.model';

/** The editable shape of one credential row. */
export interface CredentialDraft {
  tab: CredentialTabKey;
  year: string;
  periodEn: string;
  periodAr: string;
  titleEn: string;
  titleAr: string;
  orgEn: string;
  orgAr: string;
  locationEn: string;
  locationAr: string;
  summaryEn: string;
  summaryAr: string;
  highlightsEn: string;
  highlightsAr: string;
  stack: string;
  credentialId: string;
  statusEn: string;
  statusAr: string;
  featured: boolean;
  order: number;
  isActive: boolean;
}

/** A blank draft for a new row. */
export function emptyCredentialDraft(order: number): CredentialDraft {
  return {
    tab: 'work',
    year: '',
    periodEn: '',
    periodAr: '',
    titleEn: '',
    titleAr: '',
    orgEn: '',
    orgAr: '',
    locationEn: '',
    locationAr: '',
    summaryEn: '',
    summaryAr: '',
    highlightsEn: '',
    highlightsAr: '',
    stack: '',
    credentialId: '',
    statusEn: '',
    statusAr: '',
    featured: false,
    order,
    isActive: true
  };
}

function splitEntries(value: string, separator: RegExp): string[] {
  return value
    .split(separator)
    .map(entry => entry.trim())
    .filter(Boolean);
}

/** Split a comma/newline separated list into trimmed, non-empty entries. */
export function toList(value: string): string[] {
  return splitEntries(value, /[\n,]/);
}

/** One entry per line. Highlights are sentences, so a comma is part of the text. */
export function toLines(value: string): string[] {
  return splitEntries(value, /\n/);
}

@Component({
  selector: 'app-credential-form',
  standalone: true,
  imports: [FormsModule, SelectFieldComponent],
  templateUrl: './credential-form.component.html'
})
export class CredentialFormComponent {
  @Input({ required: true }) draft!: CredentialDraft;
  @Input() editing = false;
  @Input() busy = false;
  @Input() error: string | null = null;
  @Output() save = new EventEmitter<CredentialPayload>();
  @Output() cancel = new EventEmitter<void>();

  submitted = false;

  readonly tabs = CREDENTIAL_TABS;
  readonly tabLabels = CREDENTIAL_TAB_LABELS;
  readonly tabOptions: SelectOptionValue[] = CREDENTIAL_TABS.map(tab => ({ value: tab, label: CREDENTIAL_TAB_LABELS[tab] }));

  /** Limits mirror CredentialValidator in the API. */
  validationError(): string | null {
    const d = this.draft;
    const required: [string, string, number][] = [
      ['Year', d.year, 10],
      ['Title (English)', d.titleEn, 200],
      ['Title (Arabic)', d.titleAr, 200],
      ['Period (English)', d.periodEn, 100],
      ['Period (Arabic)', d.periodAr, 100],
      ['Organisation (English)', d.orgEn, 150],
      ['Organisation (Arabic)', d.orgAr, 150],
      ['Summary (English)', d.summaryEn, 1000],
      ['Summary (Arabic)', d.summaryAr, 1000]
    ];
    for (const [label, value, max] of required) {
      if (!value.trim()) return `${label} is required.`;
      if (value.length > max) return `${label} must not exceed ${max} characters.`;
    }
    if (!Number.isInteger(d.order) || d.order < 0) return 'Display order must be a non-negative integer.';
    if (d.credentialId.length > 100) return 'Credential ID must not exceed 100 characters.';
    if (d.locationEn.length > 150 || d.locationAr.length > 150) return 'Location must not exceed 150 characters.';
    if (d.statusEn.length > 50 || d.statusAr.length > 50) return 'Status must not exceed 50 characters.';
    if (toLines(d.highlightsEn).length > 10 || toLines(d.highlightsAr).length > 10) {
      return 'A credential can carry at most 10 highlight points.';
    }
    if (toList(d.stack).length > 20) return 'A credential can carry at most 20 stack entries.';
    return null;
  }

  onSubmit(form: NgForm): void {
    this.submitted = true;
    const error = this.validationError();
    if (error || form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    const d = this.draft;
    this.save.emit({
      tab: d.tab,
      year: d.year.trim(),
      periodEn: d.periodEn.trim(),
      periodAr: d.periodAr.trim(),
      titleEn: d.titleEn.trim(),
      titleAr: d.titleAr.trim(),
      orgEn: d.orgEn.trim(),
      orgAr: d.orgAr.trim(),
      locationEn: d.locationEn.trim(),
      locationAr: d.locationAr.trim(),
      summaryEn: d.summaryEn.trim(),
      summaryAr: d.summaryAr.trim(),
      highlightsEn: toLines(d.highlightsEn),
      highlightsAr: toLines(d.highlightsAr),
      stack: toList(d.stack),
      credentialId: d.credentialId.trim() || null,
      statusEn: d.statusEn.trim() || null,
      statusAr: d.statusAr.trim() || null,
      featured: d.featured,
      order: d.order,
      isActive: d.isActive
    });
  }
}
