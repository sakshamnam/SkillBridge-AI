import { generatePersonalPortfolio } from '../services/geminiService.js';
import { AppError } from '../middleware/errorMiddleware.js';

export const createPortfolio = async (req, res, next) => {
  try {
    const input = req.body || {};
    const name = String(input.name || '').trim();
    const headline = String(input.headline || '').trim();
    const bio = String(input.bio || '').trim();

    if (!name || !headline || !bio) {
      throw new AppError('Name, professional headline and bio are required.', 400, 'VALIDATION_ERROR');
    }

    const portfolio = await generatePersonalPortfolio({
      name: name.slice(0, 100),
      headline: headline.slice(0, 160),
      bio: bio.slice(0, 1200),
      skills: String(input.skills || '').slice(0, 800),
      education: String(input.education || '').slice(0, 500),
      projects: String(input.projects || '').slice(0, 1600),
      experience: String(input.experience || '').slice(0, 1000),
      github: String(input.github || '').slice(0, 200),
      linkedin: String(input.linkedin || '').slice(0, 200),
      email: String(input.email || '').slice(0, 200),
    });

    res.status(200).json({ success: true, portfolio });
  } catch (error) {
    next(error);
  }
};
