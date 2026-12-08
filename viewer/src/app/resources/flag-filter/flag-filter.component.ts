import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import type { Column } from '../resources-list/resources-list.component';

export interface FlagFilterData {
  columns: Column[];
  selected: string[];
}

/** Lets the user pick yes/no properties that must be fulfilled */
@Component({
  selector: 'app-flag-filter',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatTooltipModule,
    FormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <h1 mat-dialog-title>Required properties</h1>
    <mat-dialog-content>
      @for (group of groups; track group.title) {
        <h3>{{ group.title }}</h3>
        @for (column of group.columns; track column.id) {
          <div>
            <mat-checkbox [(ngModel)]="checked[column.id]">
              {{ column.field.title }}
              <mat-icon inline [matTooltip]="column.tooltip">info</mat-icon>
            </mat-checkbox>
          </div>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [mat-dialog-close]="result()">Apply</button>
    </mat-dialog-actions>
  `,
})
export class FlagFilterComponent {
  private data = inject<FlagFilterData>(MAT_DIALOG_DATA);

  checked: Record<string, boolean> = Object.fromEntries(this.data.selected.map(id => [id, true]));

  /** columns grouped by the referenced field (own fields first) */
  groups = this.data.columns.reduce<{ title: string; columns: Column[] }[]>((groups, column) => {
    const title = column.via?.title ?? 'Properties';
    let group = groups.find(g => g.title === title);
    if (!group) {
      group = { title, columns: [] };
      groups.push(group);
    }
    group.columns.push(column);
    return groups;
  }, []);

  result() {
    return Object.keys(this.checked).filter(id => this.checked[id]);
  }
}
