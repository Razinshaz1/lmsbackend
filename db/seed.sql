-- LMS Seed Data (MySQL 8+ / Aiven MySQL)
-- Run after schema.sql: mysql --host=... --port=... --user=... --password=... --ssl-ca=ca.pem defaultdb < db/seed.sql
-- Safe to re-run (idempotent via ON DUPLICATE KEY UPDATE).

SET NAMES utf8mb4;

-- Subjects
INSERT INTO subjects (id, title, slug, description, thumbnail_url, is_published)
VALUES
  (
    1,
    'Java Full Stack Fundamentals',
    'java-full-stack-fundamentals',
    'Master core Java syntax, object-oriented programming, and Spring Boot backend development step by step with curated, sequential video lessons.',
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80',
    1
  ),
  (
    2,
    'React & Next.js Mastery',
    'react-nextjs-mastery',
    'Go from React hooks and component architecture to modern Next.js App Router applications styled cleanly with Tailwind CSS.',
    'https://images.unsplash.com/photo-1593062096033-9a26b09da705?auto=format&fit=crop&w=1200&q=80',
    1
  )
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  slug = VALUES(slug),
  description = VALUES(description),
  thumbnail_url = VALUES(thumbnail_url),
  is_published = VALUES(is_published);

-- Sections (2 per subject)
INSERT INTO sections (id, subject_id, title, order_index)
VALUES
  (1, 1, 'Core Java Foundations', 1),
  (2, 1, 'Spring Boot & Deep Dive Practice', 2),
  (3, 2, 'Modern React Essentials', 1),
  (4, 2, 'Next.js App Router & Tailwind CSS', 2)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  order_index = VALUES(order_index);

-- Videos (3 real embeddable YouTube videos per section)
INSERT INTO videos (id, section_id, title, description, youtube_url, duration_seconds, order_index)
VALUES
  -- Subject 1, Section 1: Core Java Foundations
  (
    1,
    1,
    'Java in 100 Seconds',
    'A fast, high-level overview of Java, the JVM, bytecode, and why Java remains a staple for backend engineering.',
    'https://www.youtube.com/watch?v=l9AzO1FMgM8',
    144,
    1
  ),
  (
    2,
    1,
    'Java Full Course for Beginners',
    'Learn Java fundamentals including types, control flow, clean coding habits, and your first complete console project.',
    'https://www.youtube.com/watch?v=eIrMbAQSU34',
    9048,
    2
  ),
  (
    3,
    1,
    'Java Programming for Beginners – Full Course',
    'Hands-on walkthrough of variables, loops, arrays, and object-oriented programming in Java.',
    'https://www.youtube.com/watch?v=A74TOX803D0',
    14975,
    3
  ),

  -- Subject 1, Section 2: Spring Boot & Deep Dive Practice
  (
    4,
    2,
    'Spring Boot Tutorial – Full Course',
    'Build RESTful backend services with Spring Boot, controllers, services, repositories, and PostgreSQL/MySQL integration.',
    'https://www.youtube.com/watch?v=9SGDpanrc8U',
    5560,
    1
  ),
  (
    5,
    2,
    'Learn Java 8 – Full Tutorial for Beginners',
    'Deepen your core Java fluency covering interfaces, exceptions, collections, and clean object design.',
    'https://www.youtube.com/watch?v=grEKMHGYyns',
    33600,
    2
  ),
  (
    6,
    2,
    'Java Full Course Practice Reference',
    'Comprehensive practical Java reference covering methods, OOP, generics, threading, and real-world exercises.',
    'https://www.youtube.com/watch?v=xk4_1vDrzzo',
    43200,
    3
  ),

  -- Subject 2, Section 1: Modern React Essentials
  (
    7,
    3,
    '10 React Hooks Explained',
    'Understand how essential React hooks work under the hood and when to reach for each one in real apps.',
    'https://www.youtube.com/watch?v=TNhaISOUy6Q',
    804,
    1
  ),
  (
    8,
    3,
    'Learn useState in 15 Minutes',
    'A focused walkthrough of component state updates, functional setters, and avoiding common React pitfalls.',
    'https://www.youtube.com/watch?v=O6P86uwfdR0',
    930,
    2
  ),
  (
    9,
    3,
    'React Tutorial for Beginners',
    'Build modern, reusable TypeScript React components with props, state, events, and clean composition patterns.',
    'https://www.youtube.com/watch?v=SqcY0GlETPk',
    4800,
    3
  ),

  -- Subject 2, Section 2: Next.js App Router & Tailwind CSS
  (
    10,
    4,
    'Next.js in 100 Seconds + Beginner Tutorial',
    'Quickly grasp SSR, SSG, routing, and why Next.js is the standard full-stack framework for React.',
    'https://www.youtube.com/watch?v=Sklc_fQBmcs',
    720,
    1
  ),
  (
    11,
    4,
    'Tailwind CSS in 100 Seconds',
    'Discover utility-first styling for building crisp, responsive interfaces rapidly without context switching.',
    'https://www.youtube.com/watch?v=mr15Xzb1Ook',
    150,
    2
  ),
  (
    12,
    4,
    'Next.js App Router – The Basics',
    'Explore nested layouts, Server Components, streaming, and data fetching inside the Next.js App Router.',
    'https://www.youtube.com/watch?v=__mSgDEOyv8',
    1080,
    3
  )
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  description = VALUES(description),
  youtube_url = VALUES(youtube_url),
  duration_seconds = VALUES(duration_seconds),
  order_index = VALUES(order_index);
