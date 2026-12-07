import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { ClipboardModule, Clipboard } from '@angular/cdk/clipboard';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CatalogService } from '../../catalog/catalog.service';
import { Field } from '../../catalog/catalog.types';
import { WalletsService } from '../wallets.service';

/** field types the form can edit; the others can be added to the JSON by hand */
const EDITABLE = [
  'text',
  'longtext',
  'url',
  'contact',
  'boolean',
  'date',
  'enum',
  'enum[]',
  'ref[]',
  'support',
];

/**
 * Generates the JSON file of a new wallet. The form is built from the wallet fields
 * in config/overview.yaml.
 */
@Component({
  selector: 'app-wallets-add',
  imports: [
    MatDialogModule,
    MatButtonModule,
    ReactiveFormsModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatDividerModule,
    ClipboardModule,
    MatSnackBarModule,
  ],
  templateUrl: './wallets-add.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './wallets-add.component.scss',
})
export class WalletsAddComponent {
  walletsService = inject(WalletsService);
  catalog = inject(CatalogService);
  private clipboard = inject(Clipboard);
  private snackBar = inject(MatSnackBar);

  fields: Field[] = this.catalog.walletEntity.fields.filter(f => EDITABLE.includes(f.type));
  manualFields: Field[] = this.catalog.walletEntity.fields.filter(f => !EDITABLE.includes(f.type));
  form = new FormGroup(
    Object.fromEntries(
      this.fields.map(f => [f.key, new FormControl(this.initial(f), this.validators(f))])
    )
  );
  json = toSignal(this.form.valueChanges.pipe(map(() => this.getJSON())), {
    initialValue: this.getJSON(),
  });

  private initial(field: Field): unknown {
    if (field.type === 'date') return new Date().toISOString().slice(0, 10);
    if (['enum[]', 'ref[]', 'support'].includes(field.type)) return [];
    return field.default ?? '';
  }

  private validators(field: Field): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (field.required) validators.push(Validators.required);
    if (field.type === 'url') validators.push(Validators.pattern(/^https?:\/\/\S+$/));
    if (field.maxLength) validators.push(Validators.maxLength(field.maxLength));
    return validators;
  }

  isSelect(field: Field) {
    return ['boolean', 'enum', 'enum[]', 'ref[]', 'support'].includes(field.type);
  }

  isMultiple(field: Field) {
    return ['enum[]', 'ref[]', 'support'].includes(field.type);
  }

  /** suggested file name, derived from company and name */
  fileName(): string {
    const value = this.form.getRawValue() as Record<string, string>;
    const slug = `${value['name'] ?? ''}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${slug || 'my-wallet'}.json`;
  }

  getJSON(): string {
    const value = this.form?.getRawValue() as Record<string, unknown> | undefined;
    const json: Record<string, unknown> = { $schema: '../../schemas/wallets.json' };
    for (const field of this.fields) {
      let v = value?.[field.key];
      if (v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0)) {
        continue;
      }
      if (field.type === 'boolean') v = v === true || v === 'true';
      json[field.key] = v;
    }
    return JSON.stringify(json, null, 2) + '\n';
  }

  /** opens GitHub with a prefilled new file; GitHub forks the repository and opens a PR */
  githubUrl(): string {
    const params = new URLSearchParams({ filename: this.fileName(), value: this.getJSON() });
    return `${this.catalog.newFileUrl('wallets')}?${params.toString()}`;
  }

  copy() {
    this.clipboard.copy(this.getJSON());
    this.snackBar.open('Copied to clipboard', 'Dismiss', { duration: 3000 });
  }

  downloadFile() {
    const blob = new Blob([this.getJSON()], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = this.fileName();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
}
