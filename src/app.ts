import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/security';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import authRoutes from './modules/auth/auth.routes';
import healthRoutes from './modules/health/health.routes';
import progressRoutes from './modules/progress/progress.routes';
import sectionsRoutes from './modules/sections/sections.routes';
import subjectsRoutes from './modules/subjects/subjects.routes';
import usersRoutes from './modules/users/users.routes';
import videosRoutes from './modules/videos/videos.routes';

const app = express();

app.set('trust proxy', 1);

app.use(helmet());
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/subjects', subjectsRoutes);
app.use('/api/sections', sectionsRoutes);
app.use('/api/videos', videosRoutes);
app.use('/api/progress', progressRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
