-- Insert sample projects
INSERT INTO projects (name, description, created_at, updated_at) VALUES 
('Web Application Development', 'Development of web-based applications', NOW(), NOW()),
('Mobile App Development', 'Creation of mobile applications', NOW(), NOW()),
('Database Design', 'Database schema and implementation', NOW(), NOW());

-- Insert sample cards
INSERT INTO cards (owner, description, status, project_id, created_at, updated_at) VALUES 
('Alice', 'Implement user authentication system', 'todo', 1, NOW(), NOW()),
('Bob', 'Design database schema', 'in-progress', 3, NOW(), NOW()),
('Charlie', 'Write API documentation', 'done', 1, NOW(), NOW()),
('David', 'Create frontend UI components', 'backlog', 2, NOW(), NOW());

-- Insert sample comments
INSERT INTO comments (author, content, created_at, card_id) VALUES 
('Alice', 'Need to consider OAuth integration', NOW(), 1),
('Bob', 'Database design is complete', NOW(), 2),
('Charlie', 'Documentation draft ready for review', NOW(), 3);

-- Insert sample history entries
INSERT INTO history (action, old_value, new_value, timestamp, card_id) VALUES 
('created', NULL, 'todo', NOW(), 1),
('status_changed', 'backlog', 'todo', NOW(), 1),
('created', NULL, 'in-progress', NOW(), 2),
('status_changed', 'backlog', 'in-progress', NOW(), 2);