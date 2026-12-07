import { Injectable, inject } from '@angular/core';
import { CaseStudy } from './types';
import { Wallet } from '../wallets/types';
import { CatalogService } from '../catalog/catalog.service';

@Injectable({
  providedIn: 'root',
})
export class CaseStudiesService {
  private catalog = inject(CatalogService);
  private data = this.catalog.catalog.caseStudies;

  find(id: string) {
    return this.data.find(caseStudy => caseStudy.id === id);
  }

  /**
   * Returns the tooltip for the resource
   * @param resourceType
   * @returns
   */
  getTooltip(key: string) {
    return (
      this.catalog.config.entities['case-studies'].fields.find(f => f.key === key)?.description ??
      ''
    );
  }

  getByWallet(wallet: Wallet) {
    return this.data.filter((caseStudy: CaseStudy) => caseStudy.references?.includes(wallet.id));
  }

  getWallets(caseStudy: CaseStudy) {
    return (caseStudy.references as string[]).map(id => this.catalog.wallet(id) as Wallet);
  }

  /**
   * Returns all case studies but sorted by the date they were created
   * @returns
   */
  getCaseStudies() {
    return [...this.data].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getCaseStudy(id: string) {
    return this.getCaseStudies().find(caseStudy => caseStudy.id === id);
  }

  /**
   * Returns all tags of the case studies, sorted by their frequency
   */
  getTags() {
    const tags: Record<string, number> = {};
    this.data.forEach(caseStudy => {
      caseStudy.hashTags?.forEach(tag => {
        if (tags[tag]) {
          tags[tag]++;
        } else {
          tags[tag] = 1;
        }
      });
    });
    return Object.keys(tags).sort((a, b) => tags[b] - tags[a]);
  }
}
