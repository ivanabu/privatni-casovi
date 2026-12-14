import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

@Component({
  selector: 'app-star-rating',
  standalone: true,
  imports: [CommonModule, IonicModule],
  template: `
    <div class="stars" [class.interactive]="interactive">
      <ion-icon
        *ngFor="let star of stars; let i = index"
        [name]="getStarIcon(i + 1)"
        [class.filled]="i < Math.ceil(value)"
        [class.half]="i === Math.floor(value) && value % 1 >= 0.3 && value % 1 < 0.8"
        (click)="interactive && rate(i + 1)"
        [style.font-size]="size + 'px'"
        [style.color]="i < value ? color : '#d1d5db'"
      ></ion-icon>
      <span class="rating-text" *ngIf="showValue">{{ value.toFixed(1) }}</span>
      <span class="review-count" *ngIf="reviewCount !== undefined">({{ reviewCount }})</span>
    </div>
  `,
  styles: [`
    .stars {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
    .stars.interactive ion-icon {
      cursor: pointer;
      transition: transform 0.15s ease;
    }
    .stars.interactive ion-icon:hover {
      transform: scale(1.2);
    }
    .rating-text {
      margin-left: 6px;
      font-weight: 700;
      font-size: 0.95rem;
      color: #1f2937;
    }
    .review-count {
      margin-left: 2px;
      font-size: 0.82rem;
      color: #6b7280;
    }
  `]
})
export class StarRatingComponent {
  @Input() value: number = 0;
  @Input() size: number = 18;
  @Input() color: string = '#f59e0b';
  @Input() interactive: boolean = false;
  @Input() showValue: boolean = false;
  @Input() reviewCount?: number;
  @Output() ratingChange = new EventEmitter<number>();

  stars = [1, 2, 3, 4, 5];
  Math = Math;

  getStarIcon(position: number): string {
    if (position <= Math.floor(this.value)) return 'star';
    if (position === Math.ceil(this.value) && this.value % 1 >= 0.3) return 'star-half';
    return 'star-outline';
  }

  rate(value: number) {
    this.value = value;
    this.ratingChange.emit(value);
  }
}
