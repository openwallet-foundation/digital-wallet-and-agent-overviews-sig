import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CatalogService } from '../../catalog/catalog.service';
import { Category, CategoryEntry, Field, Wallet } from '../../catalog/catalog.types';
import { FieldValueComponent } from '../../catalog/field-value.component';

interface Referenced {
  field: Field;
  category: Category;
  entry: CategoryEntry;
}

/** Detail view of an entry of any technology category */
@Component({
  selector: 'app-resources-show',
  imports: [
    MatIconModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatDividerModule,
    MatTooltipModule,
    FieldValueComponent,
  ],
  templateUrl: './resources-show.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './resources-show.component.scss',
})
export class ResourcesShowComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);
  catalog = inject(CatalogService);

  category?: Category;
  entry?: CategoryEntry;
  fields: Field[] = [];
  /** entries this entry references, e.g. the format of a profile */
  referenced: Referenced[] = [];
  /** entries referencing this entry, e.g. profiles using a format */
  referencedBy: ReturnType<CatalogService['referencedBy']> = [];
  directWallets: Wallet[] = [];
  impliedWallets: Wallet[] = [];
  supersededByField?: Field;

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const categoryParam = this.route.snapshot.data['category'] ?? params.get('category');
      const id = params.get('id');
      this.category = this.catalog.category(categoryParam);
      this.entry = this.category ? this.catalog.entry(this.category.id, id) : undefined;
      if (!this.category || !this.entry) {
        this.router.navigate(['/']);
        this.snackBar.open(`${id} not found`, 'Close', { duration: 5000 });
        return;
      }
      if (
        this.entry.id !== id ||
        (!this.route.snapshot.data['category'] && this.category.id !== categoryParam)
      ) {
        // legacy url using names, redirect to the canonical one
        this.router.navigate([this.category.route, this.entry.id], { replaceUrl: true });
        return;
      }
      this.load(this.category, this.entry);
    });
  }

  private load(category: Category, entry: CategoryEntry) {
    this.fields = this.catalog.detailFields(category);
    this.supersededByField = category.fields.find(f => f.key === 'supersededBy');
    this.referenced = this.fields
      .filter(f => f.type === 'ref' && f.to !== category.id && entry[f.key])
      .map(field => ({
        field,
        category: this.catalog.category(field.to)!,
        entry: this.catalog.entry(field.to!, entry[field.key] as string)!,
      }))
      .filter(r => r.entry);
    this.referencedBy = this.catalog.referencedBy(category.id, entry.id);
    const wallets = this.catalog.walletsSupporting(category.id, entry.id);
    const isImplied = (w: Wallet) =>
      w.support[category.id].find(s => s.id === entry.id)?.via?.length;
    this.directWallets = wallets.filter(w => !isImplied(w));
    this.impliedWallets = wallets.filter(w => isImplied(w));
  }

  /** Link to the definition of a field, see DefinitionComponent */
  definitionLink(field: Field): string[] {
    return ['/definitions', this.category!.id, field.key];
  }
}
