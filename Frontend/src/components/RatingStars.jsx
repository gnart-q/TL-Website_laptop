import { Star } from 'lucide-react';

export function RatingStars({ rating = 0, size = 'sm', interactive = false, onChange }) {
  const iconClass = size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(Number(rating));
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onChange?.(star)}
            className={`${interactive ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'} focus:outline-none`}
            aria-label={`${star} sao`}
          >
            <Star
              className={`${iconClass} ${
                filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300 fill-slate-100'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

