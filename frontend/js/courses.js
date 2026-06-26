// frontend/js/courses.js

document.addEventListener('DOMContentLoaded', () => {
  const coursesList        = document.getElementById('coursesList');
  const addCourseBtn       = document.getElementById('addCourseBtn');
  const courseFormContainer = document.getElementById('courseFormContainer');
  const courseForm         = document.getElementById('courseForm');
  const formTitle          = document.getElementById('formTitle');
  const courseIdInput      = document.getElementById('courseId');
  const titleInput         = document.getElementById('title');
  const codeInput          = document.getElementById('code');
  const creditsInput       = document.getElementById('credits');
  const descriptionInput   = document.getElementById('description');
  const courseError        = document.getElementById('courseError');
  const cancelBtn          = document.getElementById('cancelBtn');

  const API_URL = '/api/courses';
  let loggedInUser = null;

  // ── Helpers ──────────────────────────────────────────────

  function showError(message) {
    if (!courseError) return;
    courseError.textContent = message;
    courseError.style.display = message ? 'block' : 'none';
  }

  function sanitize(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function setLoading(isLoading) {
    if (isLoading) {
      coursesList.innerHTML = '<div class="loading-state"><div class="spinner"></div></div>';
    }
  }

  // ── Form open / close ─────────────────────────────────────

  function openForm(title = 'Add new course') {
    formTitle.textContent = title;
    courseFormContainer.style.display = 'block';
    showError('');
    courseFormContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function closeForm() {
    courseFormContainer.style.display = 'none';
    courseForm.reset();
    courseIdInput.value = '';
    showError('');
  }

  // ── Fetch logged-in user ──────────────────────────────────

  async function getLoggedInUser() {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        loggedInUser = data.user;
      }
    } catch (_) { /* silently ignore */ }
  }

  // ── Load & render courses ─────────────────────────────────

  async function loadCourses() {
    setLoading(true);
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error('fetch failed');
      const courses = await res.json();
      renderCourses(courses);
    } catch (err) {
      coursesList.innerHTML = `
        <div class="empty-state">
          <p>⚠️ Could not load courses. Check your connection and try refreshing.</p>
        </div>`;
    }
  }

  function renderCourses(courses) {
    if (!courses.length) {
      coursesList.innerHTML = `
        <div class="empty-state">
          <p>No courses yet — be the first to add one!</p>
        </div>`;
      return;
    }

    coursesList.innerHTML = '';

    courses.forEach(course => {
      const isOwner =
        loggedInUser &&
        course.createdBy &&
        (loggedInUser._id === course.createdBy._id ||
         loggedInUser._id === course.createdBy);

      const creatorName =
        course.createdBy && course.createdBy.name
          ? course.createdBy.name
          : 'Unknown';

      const card = document.createElement('div');
      card.className = 'course-card';
      card.innerHTML = `
        <div>
          <div class="course-code">${sanitize(course.code)}</div>
          <div class="course-title">${sanitize(course.title)}</div>
          <p class="course-desc">${sanitize(course.description || 'No description provided.')}</p>
        </div>
        <div>
          <div class="course-meta">
            <span><strong>Credits:</strong> ${course.credits}</span>
            <span><strong>By:</strong> ${sanitize(creatorName)}</span>
          </div>
          ${isOwner ? `
          <div class="course-actions">
            <button class="btn-edit" data-id="${course._id}">Edit</button>
            <button class="btn-delete" data-id="${course._id}">Delete</button>
          </div>` : ''}
        </div>`;
      coursesList.appendChild(card);
    });

    // Bind action buttons after render
    coursesList.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', () => editCourse(btn.dataset.id));
    });
    coursesList.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', () => deleteCourse(btn.dataset.id));
    });
  }

  // ── Edit ──────────────────────────────────────────────────

  async function editCourse(id) {
    try {
      const res = await fetch(`${API_URL}/${id}`);
      if (!res.ok) throw new Error('not found');
      const course = await res.json();

      courseIdInput.value   = course._id;
      titleInput.value      = course.title;
      codeInput.value       = course.code;
      creditsInput.value    = course.credits;
      descriptionInput.value = course.description || '';

      openForm('Edit course');
      titleInput.focus();
    } catch (_) {
      alert('Could not load course details. Please try again.');
    }
  }

  // ── Delete ────────────────────────────────────────────────

  async function deleteCourse(id) {
    if (!confirm('Delete this course? This cannot be undone.')) return;
    try {
      const res  = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        loadCourses();
      } else {
        alert(data.error || 'Could not delete course.');
      }
    } catch (_) {
      alert('Network error. Please try again.');
    }
  }

  // ── Save (add / update) ───────────────────────────────────

  courseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');

    const id          = courseIdInput.value.trim();
    const title       = titleInput.value.trim();
    const code        = codeInput.value.trim();
    const credits     = parseInt(creditsInput.value, 10);
    const description = descriptionInput.value.trim();

    // Client-side validation
    if (!title)              { showError('Course title is required.'); return; }
    if (title.length < 3)   { showError('Title must be at least 3 characters.'); return; }
    if (!code)               { showError('Course code is required.'); return; }
    if (code.length < 3)    { showError('Code must be at least 3 characters.'); return; }
    if (isNaN(credits) || credits < 1 || credits > 6) {
      showError('Credits must be a number between 1 and 6.'); return;
    }

    const btn = document.getElementById('saveCourseBtn');
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
      const method = id ? 'PUT' : 'POST';
      const url    = id ? `${API_URL}/${id}` : API_URL;

      const res  = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, code, credits, description })
      });
      const data = await res.json();

      if (res.ok) {
        closeForm();
        loadCourses();
      } else {
        showError(data.error || 'Failed to save. Please try again.');
      }
    } catch (_) {
      showError('Network error. Check your connection and try again.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save course';
    }
  });

  // ── Toolbar & cancel ──────────────────────────────────────

  addCourseBtn.addEventListener('click', () => {
    openForm('Add new course');
    titleInput.focus();
  });

  cancelBtn.addEventListener('click', closeForm);

  // ── Init ──────────────────────────────────────────────────

  getLoggedInUser().then(loadCourses);
});
