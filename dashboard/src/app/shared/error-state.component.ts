import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-error-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: "./error-state.component.html"
})
export class ErrorStateComponent {
  @Input() title = 'Failed to load data';
  @Input() error: string | null = null;
  /** A strip above content that is still on screen, instead of a full panel. */
  @Input() compact = false;
  @Input() retryLabel = 'Try again';
  @Output() retry = new EventEmitter<void>();
}
