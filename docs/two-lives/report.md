# Two lives: the evidence report

Written by `npm run two-lives:report`. It plays all 2048 combinations of answers with the same 500 seeds of luck: 1,024,000 pairs of lives.
Nothing here has a target. 50 is the average adult in Romania and 10 points is the usual distance between one person and that average.

## Which place does better

| | Village | Bucharest |
|---|---|---|
| Average level over a life | 49.68 | 49.51 |
| Does better, share of lives | 100% | 0% |

In 100% of lives the two places end up less than one point apart.

| At birth | At 40 | Village better | Bucharest better | Village average | Bucharest average |
|---|---|---|---|---|---|
| I love having people around | More people | 100% | 0% | 50.10 | 49.93 |
| I need my own space | More people | 100% | 0% | 49.78 | 49.61 |
| I love having people around | More space | 100% | 0% | 49.57 | 49.40 |
| I need my own space | More space | 100% | 0% | 49.25 | 49.08 |

### What the result rests on

The same lives from other starting levels.

| Start | Village better | Bucharest better | Village average | Bucharest average |
|---|---|---|---|---|
| As in the game | 100% | 0% | 49.68 | 49.51 |
| As measured, without equal income | 0% | 100% | 49.54 | 49.71 |
| Without closer neighbours in the village | 50% | 3% | 49.54 | 49.54 |

## The unsaid moments

"Badly" and "well": the three effects of the outcome add up to less, or more, than 0.

### In the village

| Age | Answer | | Goes badly | Goes well |
|---|---|---|---|---|
| 16 | Tell someone | says it | 49.5% | 50.5% |
| 16 | Keep it to yourself | stays silent | 50.7% | 49.3% |
| 29 | Say it | says it | 50.1% | 49.9% |
| 29 | Wait | stays silent | 49.8% | 50.2% |
| 47 | Tell him | says it | 49.8% | 50.2% |
| 47 | Leave it unsaid | stays silent | 50.5% | 49.5% |
| 51 | Tell them you know | says it | 49.9% | 50.1% |
| 51 | Say nothing | stays silent | 50.6% | 49.4% |

### In Bucharest

| Age | Answer | | Goes badly | Goes well |
|---|---|---|---|---|
| 16 | Tell someone | says it | 49.5% | 50.5% |
| 16 | Keep it to yourself | stays silent | 50.7% | 49.3% |
| 29 | Say it | says it | 50.1% | 49.9% |
| 29 | Wait | stays silent | 49.8% | 50.2% |
| 47 | Tell him | says it | 49.8% | 50.2% |
| 47 | Leave it unsaid | stays silent | 50.5% | 49.5% |
| 51 | Tell them you know | says it | 49.9% | 50.1% |
| 51 | Say nothing | stays silent | 50.6% | 49.4% |

## Every answer

Over 20,000 draws. Effect: the mean of the three measures at that moment, before it fades. "Better": how often this answer beats the other in the same life; ties count for neither. "Clearly": by at least 5 points, about the least people notice.

| Age | Answer | Village: effect | Better | Clearly | Bucharest: effect | Better | Clearly |
|---|---|---|---|---|---|---|---|
| 0 | I love having people around | 0.45 | 74.5% | 25% | 0.45 | 74.5% | 25% |
| 0 | I need my own space | −0.50 | 25.5% | 25.5% | −0.50 | 25.5% | 25.5% |
| 7 | Go out and play | 0.02 | 24.9% | 24.9% | 0.02 | 24.9% | 24.9% |
| 7 | Stay in with a book | 0.00 | 24.7% | 24.7% | 0.00 | 24.7% | 24.7% |
| 16 | Tell someone | 0.71 | 75.7% | 25.5% | 0.71 | 75.7% | 25.5% |
| 16 | Keep it to yourself | −0.74 | 24.3% | 24.3% | −0.74 | 24.3% | 24.3% |
| 26 | Work more | −0.27 | 24.8% | 24.8% | −0.27 | 24.8% | 24.8% |
| 26 | Keep your evenings | 0.06 | 75.2% | 24.8% | 0.06 | 75.2% | 24.8% |
| 29 | Say it | 0.83 | 74.8% | 25% | 0.83 | 74.8% | 25% |
| 29 | Wait | −0.82 | 25.2% | 0% | −0.82 | 25.2% | 0% |
| 33 | Ask for help | 1.67 | 75.1% | 25% | 1.51 | 75.1% | 25% |
| 33 | Manage alone | 1.32 | 24.9% | 24.9% | 1.32 | 24.9% | 24.9% |
| 40 | More people | 0.51 | 75.2% | 25.3% | 0.51 | 75.2% | 25.3% |
| 40 | More space | −0.54 | 24.8% | 24.8% | −0.54 | 24.8% | 24.8% |
| 42 | See a doctor today | −0.26 | 10.4% | 0% | −0.24 | 11.9% | 0% |
| 42 | Wait a while | −0.26 | 10.6% | 0% | −0.26 | 10.6% | 0% |
| 47 | Tell him | 0.85 | 75.1% | 25.5% | 0.85 | 75.1% | 25.5% |
| 47 | Leave it unsaid | −0.88 | 24.9% | 24.9% | −0.88 | 24.9% | 24.9% |
| 51 | Tell them you know | 0.01 | 25% | 25% | 0.01 | 25% | 25% |
| 51 | Say nothing | −0.06 | 24.3% | 24.3% | −0.06 | 24.3% | 24.3% |
| 68 | Let people in | −5.91 | 77.6% | 22.3% | −5.91 | 77.6% | 22.3% |
| 68 | Be alone for a while | −6.40 | 22.4% | 22.4% | −6.40 | 22.4% | 22.4% |

## Look again

Where one side does better in more than 70% of lives. What was checked is in `evidence.md`.

- the village does better in 100% of lives
- born answer 1 does better than the other in 74.5% of lives in the village
- born answer 1 does better than the other in 74.5% of lives in Bucharest
- sad answer 1 does better than the other in 75.7% of lives in the village
- sad answer 1 does better than the other in 75.7% of lives in Bucharest
- work answer 2 does better than the other in 75.2% of lives in the village
- work answer 2 does better than the other in 75.2% of lives in Bucharest
- love answer 1 does better than the other in 74.8% of lives in the village
- love answer 1 does better than the other in 74.8% of lives in Bucharest
- child answer 1 does better than the other in 75.1% of lives in the village
- child answer 1 does better than the other in 75.1% of lives in Bucharest
- now answer 1 does better than the other in 75.2% of lives in the village
- now answer 1 does better than the other in 75.2% of lives in Bucharest
- father answer 1 does better than the other in 75.1% of lives in the village
- father answer 1 does better than the other in 75.1% of lives in Bucharest
- partner answer 1 does better than the other in 77.6% of lives in the village
- partner answer 1 does better than the other in 77.6% of lives in Bucharest
