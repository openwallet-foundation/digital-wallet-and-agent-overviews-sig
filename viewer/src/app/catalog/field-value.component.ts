import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterModule } from '@angular/router';
import { FormatPipe } from '../shared/format.pipe';
import { CatalogService } from './catalog.service';
import { Field, Flag, Support } from './catalog.types';

/**
 * Renders the value of any configured field based on its type. Used by all tables and
 * detail views, so a new field in the config is displayed without further changes.
 */
@Component({
  selector: 'app-field-value',
  imports: [MatIconModule, MatTooltipModule, RouterModule, FormatPipe],
  template: `
    @let v = value();
    @let f = field();
    @if (isEmpty()) {
      @if (compact()) {
        <mat-icon class="unknown" matTooltip="unknown">question_mark</mat-icon>
      } @else {
        <span class="unknown">unknown</span>
      }
    } @else {
      @switch (f.type) {
        @case ('boolean') {
          <mat-icon [attr.aria-label]="v ? 'yes' : 'no'">{{ v ? 'done' : 'close' }}</mat-icon>
        }
        @case ('flag') {
          <span class="flag" [matTooltip]="flagDescription()">
            <mat-icon [attr.aria-label]="catalog.flagValue(flag()) ? 'yes' : 'no'">{{
              catalog.flagValue(flag()) ? 'done' : 'close'
            }}</mat-icon>
            @if (flagDescription()) {
              @if (compact()) {
                *
              } @else {
                <span class="flag-description">{{ flagDescription() }}</span>
              }
            }
          </span>
        }
        @case ('url') {
          <a [href]="v" target="_blank" rel="noopener">{{ v }}</a>
        }
        @case ('contact') {
          <a [href]="contactLink(string())" target="_blank" rel="noopener">{{ v }}</a>
        }
        @case ('enum') {
          <span>{{ catalog.enumLabel(f, string()) }}</span>
        }
        @case ('enum[]') {
          <span>{{ labels().join(', ') }}</span>
        }
        @case ('text[]') {
          <span>{{ strings().join(', ') }}</span>
        }
        @case ('ref') {
          <a [routerLink]="catalog.entryLink(f.to!, string())">{{
            catalog.entryName(f.to!, string())
          }}</a>
        }
        @case ('ref[]') {
          <span class="list">
            @for (id of strings(); track id) {
              <a [routerLink]="catalog.entryLink(f.to!, id)">{{ catalog.entryName(f.to!, id) }}</a>
            }
          </span>
        }
        @case ('support') {
          <span class="list">
            @for (s of supports(); track s.id) {
              <span class="support" [class.implied]="s.via?.length">
                <a
                  [routerLink]="catalog.entryLink(f.to!, s.id)"
                  [matTooltip]="catalog.supportTooltip(s)"
                  >{{ catalog.supportLabel(f.to!, s) }}</a
                >
                @if (s.evidence) {
                  <a [href]="s.evidence" target="_blank" rel="noopener" matTooltip="Evidence">
                    <mat-icon inline>verified</mat-icon>
                  </a>
                }
              </span>
            }
          </span>
        }
        @case ('link[]') {
          <span class="list">
            @for (link of links(); track link.url) {
              <a [href]="link.url" target="_blank" rel="noopener">{{ link.name }}</a>
            }
          </span>
        }
        @case ('contact[]') {
          <span class="list">
            @for (c of contacts(); track c.name) {
              @if (c.contact) {
                <a [href]="contactLink(c.contact)" target="_blank" rel="noopener">{{ c.name }}</a>
              } @else {
                <span>{{ c.name }}</span>
              }
            }
          </span>
        }
        @default {
          <span [innerHTML]="string() | format"></span>
        }
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: `
    :host {
      display: inline-block;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .unknown {
      opacity: 0.5;
    }
    .implied a {
      font-style: italic;
    }
    .flag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .flag-description {
      white-space: normal;
    }
  `,
})
export class FieldValueComponent {
  readonly catalog = inject(CatalogService);

  readonly field = input.required<Field>();
  readonly value = input<unknown>();
  /** compact rendering for tables */
  readonly compact = input(false);

  readonly isEmpty = computed(() => {
    const v = this.value();
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
  });
  readonly string = computed(() => String(this.value() ?? ''));
  readonly strings = computed(() => (this.value() as string[]) ?? []);
  readonly labels = computed(() =>
    this.strings().map(v => this.catalog.enumLabel(this.field(), v))
  );
  readonly flag = computed(() => this.value() as Flag);
  readonly flagDescription = computed(() => {
    const v = this.flag();
    return typeof v === 'object' && v ? (v.description ?? '') : '';
  });
  readonly supports = computed(() => (this.value() as Support[]) ?? []);
  readonly links = computed(() => (this.value() as { name: string; url: string }[]) ?? []);
  readonly contacts = computed(() => (this.value() as { name: string; contact?: string }[]) ?? []);

  contactLink(value: string) {
    return value.includes('@') && !value.startsWith('http') ? `mailto:${value}` : value;
  }
}
