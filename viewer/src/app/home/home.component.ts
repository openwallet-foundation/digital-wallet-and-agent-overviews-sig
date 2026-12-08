import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { FlexLayoutModule } from '@ngbracket/ngx-layout';
import { CatalogService } from '../catalog/catalog.service';
import { Category } from '../catalog/catalog.types';
import { MatListModule } from '@angular/material/list';

@Component({
  selector: 'app-home',
  imports: [
    FlexLayoutModule,
    MatButtonModule,
    RouterModule,
    MatDividerModule,
    MatCardModule,
    MatRippleModule,
    MatListModule,
    MatIconModule,
  ],
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  private catalog = inject(CatalogService);

  leftTabs: Category[] = [];
  rightTabs: Category[] = [];

  ngOnInit(): void {
    const tabs = this.catalog.resourceCategories;
    const midIndex = Math.ceil(tabs.length / 2);
    this.leftTabs = tabs.slice(0, midIndex);
    this.rightTabs = tabs.slice(midIndex);
  }
}
