import { Component, Input, Output, EventEmitter, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MultipleChoiceQuestion, MultipleChoiceOption } from '@ask-me-mcp/askme-shared';

/**
 * Component for responding to multiple choice questions
 * 
 * @remarks
 * This component displays multiple choice questions where users can
 * select options as true/false and add comments to each option.
 * 
 * @example
 * ```html
 * <app-multiple-choice-response 
 *   [requestId]="request.id"
 *   [questions]="multipleChoiceQuestions"
 *   (responseSubmitted)="handleResponse($event)">
 * </app-multiple-choice-response>
 * ```
 */
@Component({
  selector: 'app-multiple-choice-response',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="multiple-choice-response">
      <div class="questions-container">
        @for (question of questions(); track question.id) {
          <div class="question-card" [class.grayed-out]="hasWontAnswer(question.id)">
            <h3 class="question-text">{{ question.text }}</h3>
            
            <!-- Won't Answer Option -->
            <div class="wont-answer-section">
              <label class="wont-answer-label">
                <input 
                  type="checkbox" 
                  [checked]="hasWontAnswer(question.id)"
                  (change)="toggleWontAnswer(question.id)"
                  [disabled]="isSubmitting()"
                  class="wont-answer-checkbox">
                <span class="wont-answer-text">Won't answer this question</span>
              </label>
            </div>
            
            <div class="options-grid" [class.disabled]="hasWontAnswer(question.id)">
              @for (option of question.options; track option.id) {
                <div class="option-item" [class.selected]="option.selected && !hasWontAnswer(question.id)">
                  <div class="option-header">
                    <label class="option-label">
                      <input 
                        type="checkbox" 
                        [checked]="option.selected"
                        (change)="toggleOption(question.id, option.id)"
                        [disabled]="isSubmitting() || hasWontAnswer(question.id)">
                      <span class="option-text">{{ option.text }}</span>
                    </label>
                  </div>
                  
                  <!-- Star Rating (only show when option is selected) -->
                  @if (option.selected && !hasWontAnswer(question.id)) {
                    <div class="importance-section">
                      <span class="importance-label">Importance:</span>
                      <div class="star-rating">
                        @for (star of [1,2,3,4,5]; track star) {
                          <button 
                            type="button"
                            class="star-button"
                            [class.filled]="(option.importance || 0) >= star"
                            (click)="setImportance(question.id, option.id, star)"
                            [disabled]="isSubmitting()"
                            [title]="star + ' star' + (star === 1 ? '' : 's')">
                            ★
                          </button>
                        }
                        <span class="rating-text">{{ option.importance || 0 }}/5</span>
                      </div>
                    </div>
                  }
                  
                  <details class="comment-section" [open]="option.comment && option.comment.length > 0">
                    <summary class="comment-toggle">
                      @if (option.comment && option.comment.length > 0) {
                        <span class="comment-indicator">💬</span>
                      } @else {
                        <span class="comment-indicator">💭</span>
                      }
                      Add comment
                    </summary>
                    <div class="comment-input-wrapper">
                      <textarea 
                        class="comment-input"
                        [(ngModel)]="option.comment"
                        placeholder="Add your comment here..."
                        [disabled]="isSubmitting() || hasWontAnswer(question.id)"
                        rows="3"
                        maxlength="500">
                      </textarea>
                      <div class="comment-counter">
                        {{ (option.comment || '').length }}/500
                      </div>
                    </div>
                  </details>
                </div>
              }
            </div>
          </div>
        }
      </div>
      
      <div class="response-actions">
        <div class="selection-summary">
          Selected: {{ selectedCount() }} / {{ totalOptions() }}
        </div>
        
        <div class="action-buttons">
          <button 
            type="button" 
            class="btn-secondary"
            (click)="clearAll()"
            [disabled]="isSubmitting() || selectedCount() === 0">
            Clear All
          </button>
          
          <button 
            type="button" 
            class="btn-primary"
            (click)="submitResponse()"
            [disabled]="isSubmitting()">
            @if (isSubmitting()) {
              <span class="spinner"></span>
              Submitting...
            } @else {
              Submit Response
            }
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .multiple-choice-response {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      max-width: 800px;
      margin: 0 auto;
      width: 100%;
      box-sizing: border-box;
    }

    .questions-container {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .question-card {
      background: #ffffff;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      padding: 1.5rem;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .question-text {
      margin: 0 0 1rem 0;
      font-size: 1.1rem;
      font-weight: 600;
      color: #333;
    }

    .question-card.grayed-out {
      opacity: 0.6;
      background: #f0f0f0;
    }

    .question-card.grayed-out .question-text {
      color: #666;
    }

    .wont-answer-section {
      margin-bottom: 1rem;
      padding: 0.75rem;
      background: #fff3cd;
      border: 1px solid #ffeaa7;
      border-radius: 6px;
    }

    .wont-answer-label {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      cursor: pointer;
      font-weight: 500;
      color: #856404;
    }

    .wont-answer-checkbox {
      width: 1.2rem;
      height: 1.2rem;
      margin: 0;
      accent-color: #ffc107;
    }

    .wont-answer-text {
      flex: 1;
    }

    .options-grid {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .options-grid.disabled {
      pointer-events: none;
      opacity: 0.5;
    }

    .option-item {
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      padding: 1rem;
      background: #fafafa;
      transition: background-color 0.2s ease;
    }

    .option-item:has(input:checked) {
      background: #e8f5e8;
      border-color: #4caf50;
    }

    .option-item.selected {
      background: #e8f5e8;
      border-color: #4caf50;
    }

    .option-header {
      margin-bottom: 0.5rem;
    }

    .importance-section {
      margin: 0.75rem 0;
      padding: 0.5rem;
      background: #f8f9fa;
      border-radius: 4px;
      border-left: 3px solid #4caf50;
    }

    .importance-label {
      display: block;
      font-size: 0.9rem;
      font-weight: 500;
      color: #555;
      margin-bottom: 0.5rem;
    }

    .star-rating {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }

    .star-button {
      background: none;
      border: none;
      font-size: 1.5rem;
      cursor: pointer;
      color: #ddd;
      transition: color 0.2s ease;
      padding: 0.25rem;
      border-radius: 4px;
    }

    .star-button:hover {
      color: #ffc107;
      background: rgba(255, 193, 7, 0.1);
    }

    .star-button.filled {
      color: #ffc107;
    }

    .star-button:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }

    .rating-text {
      margin-left: 0.5rem;
      font-size: 0.9rem;
      color: #666;
      font-weight: 500;
    }

    .option-label {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      cursor: pointer;
      font-weight: 500;
    }

    .option-label input[type="checkbox"] {
      width: 1.2rem;
      height: 1.2rem;
      margin: 0;
    }

    .option-text {
      flex: 1;
    }

    .comment-section {
      margin-top: 0.75rem;
    }

    .comment-toggle {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      cursor: pointer;
      font-size: 0.9rem;
      color: #666;
      list-style: none;
    }

    .comment-toggle::-webkit-details-marker {
      display: none;
    }

    .comment-indicator {
      font-size: 1rem;
    }

    .comment-input-wrapper {
      margin-top: 0.5rem;
      position: relative;
    }

    .comment-input {
      width: 100%;
      border: 1px solid #ddd;
      border-radius: 4px;
      padding: 0.5rem;
      font-family: inherit;
      font-size: 0.9rem;
      resize: vertical;
      min-height: 60px;
    }

    .comment-input:focus {
      outline: none;
      border-color: #2196f3;
      box-shadow: 0 0 0 2px rgba(33, 150, 243, 0.2);
    }

    .comment-counter {
      position: absolute;
      bottom: 0.25rem;
      right: 0.5rem;
      font-size: 0.75rem;
      color: #999;
      background: rgba(255, 255, 255, 0.9);
      padding: 0.125rem 0.25rem;
      border-radius: 2px;
    }

    .response-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem;
      background: #f8f9fa;
      border-radius: 8px;
      border: 1px solid #e0e0e0;
    }

    .selection-summary {
      font-weight: 500;
      color: #555;
    }

    .action-buttons {
      display: flex;
      gap: 1rem;
    }

    .btn-primary, .btn-secondary {
      padding: 0.75rem 1.5rem;
      border: none;
      border-radius: 6px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .btn-primary {
      background: #2196f3;
      color: white;
    }

    .btn-primary:hover:not(:disabled) {
      background: #1976d2;
    }

    .btn-secondary {
      background: #6c757d;
      color: white;
    }

    .btn-secondary:hover:not(:disabled) {
      background: #5a6268;
    }

    .btn-primary:disabled, .btn-secondary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .spinner {
      width: 1rem;
      height: 1rem;
      border: 2px solid transparent;
      border-top: 2px solid currentColor;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    @media (max-width: 600px) {
      .multiple-choice-response {
        gap: 1rem;
      }
      
      .question-card {
        padding: 1rem;
      }
      
      .response-actions {
        flex-direction: column;
        gap: 1rem;
        align-items: stretch;
      }
      
      .action-buttons {
        justify-content: center;
      }
    }
  `]
})
export class MultipleChoiceResponseComponent {
  @Input({ required: true }) requestId!: string;
  @Input({ required: true }) set questionsInput(value: MultipleChoiceQuestion[]) {
    // Deep clone to avoid mutating input
    this.questions.set(JSON.parse(JSON.stringify(value)));
  }
  
  @Output() responseSubmitted = new EventEmitter<{
    requestId: string;
    type: 'multiple-choice';
    questions: MultipleChoiceQuestion[];
  }>();

  questions = signal<MultipleChoiceQuestion[]>([]);
  isSubmitting = signal(false);

  selectedCount = computed(() => {
    return this.questions().reduce((count, question) => 
      count + question.options.filter(option => option.selected).length, 0
    );
  });

  totalOptions = computed(() => {
    return this.questions().reduce((count, question) => count + question.options.length, 0);
  });

  toggleOption(questionId: string, optionId: string): void {
    this.questions.update(questions => 
      questions.map(question => {
        if (question.id === questionId) {
          return {
            ...question,
            options: question.options.map(option => 
              option.id === optionId 
                ? { ...option, selected: !option.selected }
                : option
            )
          };
        }
        return question;
      })
    );
  }

  clearAll(): void {
    this.questions.update(questions => 
      questions.map(question => ({
        ...question,
        options: question.options.map(option => ({
          ...option,
          selected: false,
          comment: '',
          importance: undefined,
          wontAnswer: false
        }))
      }))
    );
  }

  hasWontAnswer(questionId: string): boolean {
    const question = this.questions().find(q => q.id === questionId);
    return question?.options.some(option => option.wontAnswer) || false;
  }

  toggleWontAnswer(questionId: string): void {
    this.questions.update(questions => 
      questions.map(question => {
        if (question.id === questionId) {
          const hasWontAnswer = question.options.some(option => option.wontAnswer);
          return {
            ...question,
            options: question.options.map(option => ({
              ...option,
              wontAnswer: !hasWontAnswer,
              // Clear selection and importance when setting won't answer
              selected: hasWontAnswer ? option.selected : false,
              importance: hasWontAnswer ? option.importance : undefined
            }))
          };
        }
        return question;
      })
    );
  }

  setImportance(questionId: string, optionId: string, rating: number): void {
    this.questions.update(questions => 
      questions.map(question => {
        if (question.id === questionId) {
          return {
            ...question,
            options: question.options.map(option => 
              option.id === optionId 
                ? { ...option, importance: rating }
                : option
            )
          };
        }
        return question;
      })
    );
  }

  submitResponse(): void {
    if (this.isSubmitting()) return;

    console.log('MultipleChoice: Submitting response for request:', this.requestId);
    console.log('MultipleChoice: Questions data:', this.questions());

    this.isSubmitting.set(true);

    try {
      this.responseSubmitted.emit({
        requestId: this.requestId,
        type: 'multiple-choice',
        questions: this.questions()
      });
      
      // Reset submitting state after a short delay to allow for resubmission if needed
      setTimeout(() => {
        this.isSubmitting.set(false);
      }, 2000);
    } catch (error) {
      console.error('MultipleChoice: Error submitting response:', error);
      this.isSubmitting.set(false);
    }
  }
}