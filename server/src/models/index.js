import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    code: { type: String, index: true },
    players: [{ name: String, color: String, score: Number }],
    rounds: [
      {
        secret: String,
        winner: String,
        winnerGuesses: Number,
        totalGuesses: Number,
        durationMs: Number,
      },
    ],
    finishedAt: Date,
  },
  { timestamps: true },
);

const dailyResultSchema = new mongoose.Schema(
  {
    date: { type: String, index: true },
    name: { type: String, maxlength: 20 },
    guesses: Number,
    hints: { type: Number, default: 0 },
    durationMs: Number,
  },
  { timestamps: true },
);
dailyResultSchema.index({ date: 1, guesses: 1, durationMs: 1 });

export const Match = mongoose.model("Match", matchSchema);
export const DailyResult = mongoose.model("DailyResult", dailyResultSchema);
