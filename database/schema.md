# MongoDB: campuscare
users: name, email (unique), passwordHash, role
complaints: studentId, title, description, location, image, category, subcategory, priority,
department, summary, explanation, missingInfo[], duplicateOf, status, timeline[], timestamps
Collections are created automatically. `npm run seed` creates the admin.
