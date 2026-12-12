import { Router } from 'express';
import { Exercise } from '../../models/Exercise.js';

const router = Router();

// Public & user-accessible catalog of active exercises (needed by landing showcase & user library)
router.get('/exercises', async (req, res) => {
  const { search, muscle, equipment, difficulty, category } = req.query;
  const filter: Record<string, unknown> = { status: 'active' };

  if (muscle && typeof muscle === 'string' && muscle !== 'all') {
    filter.muscleGroups = muscle;
  }
  if (equipment && typeof equipment === 'string' && equipment !== 'all') {
    filter.equipment = equipment;
  }
  if (difficulty && typeof difficulty === 'string' && difficulty !== 'all') {
    filter.difficulty = difficulty;
  }
  if (category && typeof category === 'string' && category !== 'all') {
    filter.category = category;
  }
  if (search && typeof search === 'string' && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { muscleGroups: { $regex: q, $options: 'i' } },
      { equipment: { $regex: q, $options: 'i' } },
    ];
  }

  const exercises = await Exercise.find(filter).sort({ name: 1 });
  res.json({ exercises });
});

router.get('/exercises/:id', async (req, res) => {
  const exercise = await Exercise.findOne({ _id: req.params.id, status: 'active' });
  if (!exercise) {
    res.status(404).json({ error: 'Exercise not found.' });
    return;
  }
  res.json({ exercise });
});

export default router;
