import { Injectable, inject } from '@angular/core';
import { Resolve, ActivatedRouteSnapshot } from '@angular/router';
import { Observable, of } from 'rxjs';
import { WalletsService } from './wallets/wallets.service';
import { CaseStudiesService } from './case-studies/case-studies.service';
import { DependenciesService } from './dependencies/dependencies.service';
import { CatalogService } from './catalog/catalog.service';

export interface SeoInformation {
  title: string;
  description?: string;
  image?: string;
}

@Injectable({
  providedIn: 'root',
})
export class SeoResolver implements Resolve<SeoInformation> {
  private walletsService = inject(WalletsService);
  private caseStudiesService = inject(CaseStudiesService);
  private dependenciesService = inject(DependenciesService);
  private catalog = inject(CatalogService);

  resolve(route: ActivatedRouteSnapshot): Observable<SeoInformation> {
    const id = route.paramMap.get('id');
    const path = route.parent?.routeConfig?.path;

    if (path?.startsWith('wallets')) {
      const wallet = this.walletsService.find(id!);
      return of(
        wallet
          ? {
              title: wallet.name,
              description: `An application provided by ${wallet.company}`,
              image: wallet.logo,
            }
          : { title: 'Wallet Not Found' }
      );
    }
    if (path?.startsWith('case-studies')) {
      const caseStudy = this.caseStudiesService.find(id!);
      return of(
        caseStudy
          ? {
              title: caseStudy.headline,
              description:
                caseStudy.summary.length > 200
                  ? `${caseStudy.summary.slice(0, 197)}...`
                  : caseStudy.summary,
              image: caseStudy.imageUrl,
            }
          : { title: 'Case Study Not Found' }
      );
    }
    if (path?.startsWith('dependencies')) {
      const dependency = this.dependenciesService.find(id!);
      return of(
        dependency
          ? { title: dependency.name, description: dependency.description }
          : { title: 'Dependency Not Found' }
      );
    }
    // technology categories (credential profiles and resources)
    const category = this.catalog.category(
      route.data['category'] ?? route.paramMap.get('category')
    );
    if (category) {
      if (!id) return of({ title: category.titlePlural, description: category.description });
      const entry = this.catalog.entry(category.id, id);
      return of(
        entry
          ? {
              title: `${category.title}: ${entry.name}`,
              description: (entry['description'] as string | undefined) ?? category.description,
            }
          : { title: `${category.title} Not Found` }
      );
    }
    return of({ title: 'Not Found' });
  }
}
