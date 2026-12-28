import { NgForm } from '@angular/forms';
import { CredentialPayload } from '../../core/models/credential.model';
import { CredentialFormComponent, emptyCredentialDraft } from './credential-form.component';

describe('CredentialFormComponent', () => {
  let component: CredentialFormComponent;

  beforeEach(() => {
    component = new CredentialFormComponent();
    component.draft = {
      ...emptyCredentialDraft(0),
      year: '2024', titleEn: 'Architect', titleAr: 'مهندس', periodEn: '2024', periodAr: '2024',
      orgEn: 'Org', orgAr: 'جهة', summaryEn: 'Summary', summaryAr: 'ملخص'
    };
  });

  function save(): CredentialPayload | undefined {
    let payload: CredentialPayload | undefined;
    component.save.subscribe(value => (payload = value));
    component.onSubmit({ invalid: false, control: { markAllAsTouched: () => undefined } } as unknown as NgForm);
    return payload;
  }

  it('keeps commas inside a highlight and splits only on new lines', () => {
    component.draft.highlightsEn = 'Built APIs, queues and jobs\nLed a team of 4';
    component.draft.highlightsAr = 'بنيت واجهات, وطوابير\nقدت فريقًا';
    component.draft.stack = 'Azure, .NET';

    const payload = save();

    expect(payload?.highlightsEn).toEqual(['Built APIs, queues and jobs', 'Led a team of 4']);
    expect(payload?.highlightsAr).toEqual(['بنيت واجهات, وطوابير', 'قدت فريقًا']);
    expect(payload?.stack).toEqual(['Azure', '.NET']);
  });

  it('applies the same limits as the API validator', () => {
    component.draft.highlightsEn = Array.from({ length: 11 }, (_, i) => `Point ${i}`).join('\n');
    expect(component.validationError()).toContain('10 highlight');
    component.draft.highlightsEn = '';

    component.draft.orgEn = 'x'.repeat(151);
    expect(component.validationError()).toContain('150');
    component.draft.orgEn = 'Org';

    component.draft.locationAr = 'x'.repeat(151);
    expect(component.validationError()).toContain('150');
    component.draft.locationAr = '';

    component.draft.statusEn = 'x'.repeat(51);
    expect(component.validationError()).toContain('50');
    component.draft.statusEn = '';

    expect(component.validationError()).toBeNull();
  });
});
