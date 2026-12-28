import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WebsitesComponent } from '../../features/websites/websites.component';
import { API_URL } from '../api.config';
import { Website } from '../models/website.model';
import { WebsiteService } from './website.service';

const logistics: Website = {
  id: 41, name: 'Logistics', slug: 'logistics', description: null, baseUrl: null,
  order: 1, isActive: true, assignedProjectsCount: 2, createdAt: '2026-01-01T00:00:00Z'
};

describe('WebsiteService', () => {
  let service: WebsiteService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    service = TestBed.inject(WebsiteService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('lets the websites page load the real rows and ids from the API', () => {
    const fixture = TestBed.createComponent(WebsitesComponent);
    fixture.detectChanges();

    controller.expectOne(`${API_URL}/Websites`).flush([logistics]);

    expect(service.websites()).toEqual([logistics]);
  });

  it('never invents websites the API does not have', () => {
    service.loadWebsites().subscribe();
    controller.expectOne(`${API_URL}/Websites`).flush([]);

    expect(service.websites()).toEqual([]);
  });
});
