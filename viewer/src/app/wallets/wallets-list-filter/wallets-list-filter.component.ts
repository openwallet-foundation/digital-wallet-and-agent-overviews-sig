import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Field } from '../../catalog/catalog.types';
import { WalletFilter, WalletsService } from '../wallets.service';

/**
 * Filter dialog. The fields come from config/overview.yaml (`filter: true` and all
 * technology categories).
 */
@Component({
  selector: 'app-wallets-list-filter',
  imports: [MatDialogModule, MatButtonModule, ReactiveFormsModule, MatInputModule, MatSelectModule],
  templateUrl: './wallets-list-filter.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './wallets-list-filter.component.scss',
})
export class WalletsListFilterComponent {
  private filter = inject<WalletFilter>(MAT_DIALOG_DATA);
  walletsService = inject(WalletsService);

  fields: Field[] = this.walletsService.filterFields();
  form = new FormGroup(
    Object.fromEntries(
      this.fields.map(f => [f.key, new FormControl<string | string[] | null>(null)])
    )
  );

  constructor() {
    if (this.filter) this.form.patchValue(this.filter);
  }

  /** single selection for boolean and enum, all others allow multiple values */
  isMultiple(field: Field) {
    return !['boolean', 'enum'].includes(field.type);
  }

  hint(field: Field) {
    return this.isMultiple(field)
      ? `Shows entries supporting all selected values. ${field.description ?? ''}`
      : (field.description ?? '');
  }

  reset() {
    this.form.reset();
  }
}
