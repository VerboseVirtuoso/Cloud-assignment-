// ============================================================
// Enterprise Document & Policy Hub (DocuVault) — Frontend JavaScript
// Handles navigation, form interactions, and API calls
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

    // ============================================================
    // DOM Elements
    // ============================================================
    const sidebar      = document.getElementById('sidebar');
    const menuToggle   = document.getElementById('menuToggle');
    const navItems     = document.querySelectorAll('.nav-item');
    const sections     = document.querySelectorAll('.content-section');
    const pageTitle    = document.getElementById('pageTitle');
    const modalOverlay = document.getElementById('modalOverlay');
    const modal        = document.getElementById('modal');
    const modalTitle   = document.getElementById('modalTitle');
    const modalBody    = document.getElementById('modalBody');
    const modalClose   = document.getElementById('modalClose');
    const toastContainer = document.getElementById('toastContainer');

    // API Base URL — update when deploying behind ALB
    const API_BASE = window.location.origin + '/api';

    // ============================================================
    // SIDEBAR NAVIGATION
    // ============================================================
    const sectionTitles = {
        'dashboard':   'Dashboard',
        'users':       'Vault Users',
        'collections': 'Collections & Workspaces',
        'documents':   'All Documents',
        'upload':      'Upload Asset to S3'
    };

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.dataset.section;

            // Update active nav
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            // Show target section
            sections.forEach(s => s.classList.remove('active'));
            const targetSection = document.getElementById(`section-${target}`);
            if (targetSection) {
                targetSection.classList.add('active');
            }

            // Update page title
            pageTitle.textContent = sectionTitles[target] || 'Dashboard';

            // Close sidebar on mobile
            sidebar.classList.remove('open');

            // Fetch data for the active section if appropriate
            if (target === 'users') fetchUsers();
            if (target === 'collections') fetchCollections();
            if (target === 'documents') fetchDocuments();
            if (target === 'dashboard') fetchDashboardStats();
        });
    });

    // Mobile menu toggle
    menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });

    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 1024 &&
            !sidebar.contains(e.target) &&
            !menuToggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    });

    // ============================================================
    // TOAST NOTIFICATIONS
    // ============================================================
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast--${type}`;
        toast.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                ${type === 'success'
                    ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'
                    : '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'}
            </svg>
            <span>${message}</span>
        `;
        toastContainer.appendChild(toast);

        // Auto-remove after 4 seconds
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    // ============================================================
    // MODAL FUNCTIONS
    // ============================================================
    function openModal(title, bodyHTML) {
        modalTitle.textContent = title;
        modalBody.innerHTML = bodyHTML;
        modalOverlay.classList.add('active');
    }

    function closeModal() {
        modalOverlay.classList.remove('active');
    }

    modalClose.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    // ============================================================
    // DATA FETCHING & RENDERING (WITH DEMO DATA FALLBACKS)
    // ============================================================

    // Fallback Mock Data
    const mockUsers = [
        { user_id: 1, first_name: 'Amit', last_name: 'Sharma', email: 'amit.sharma@company.com', role_title: 'Software Architect', department: 'Engineering', collections: [{ collection_name: 'Standard Operating Procedures' }, { collection_name: 'Devops Deployment Playbooks' }] },
        { user_id: 2, first_name: 'Priya', last_name: 'Patel', email: 'priya.patel@company.com', role_title: 'Lead Analyst', department: 'Analytics', collections: [{ collection_name: 'Q1 Financial Audits' }] },
        { user_id: 3, first_name: 'Rahul', last_name: 'Verma', email: 'rahul.verma@company.com', role_title: 'Product Manager', department: 'Management', collections: [{ collection_name: 'Standard Operating Procedures' }, { collection_name: 'Product Design Guidelines' }] },
        { user_id: 4, first_name: 'Sneha', last_name: 'Gupta', email: 'sneha.gupta@company.com', role_title: 'Security Engineer', department: 'Security & Compliance', collections: [{ collection_name: 'Security & Compliance Policies' }, { collection_name: 'Devops Deployment Playbooks' }] },
        { user_id: 5, first_name: 'Vikram', last_name: 'Singh', email: 'vikram.singh@company.com', role_title: 'QA Lead', department: 'Quality Assurance', collections: [{ collection_name: 'Devops Deployment Playbooks' }, { collection_name: 'Standard Operating Procedures' }] },
        { user_id: 6, first_name: 'Neha', last_name: 'Reddy', email: 'neha.reddy@company.com', role_title: 'Lead UI Designer', department: 'Product Design', collections: [{ collection_name: 'Product Design Guidelines' }, { collection_name: 'Q1 Financial Audits' }] },
        { user_id: 7, first_name: 'Arjun', last_name: 'Kumar', email: 'arjun.kumar@company.com', role_title: 'Principal Engineer', department: 'Engineering', collections: [{ collection_name: 'Devops Deployment Playbooks' }, { collection_name: 'Security & Compliance Policies' }] },
        { user_id: 8, first_name: 'Kavita', last_name: 'Joshi', email: 'kavita.joshi@company.com', role_title: 'Operations Specialist', department: 'Operations', collections: [{ collection_name: 'Standard Operating Procedures' }, { collection_name: 'Q1 Financial Audits' }] }
    ];

    const mockCollections = [
        { collection_id: 1, collection_name: 'Standard Operating Procedures', description: 'Company-wide standard guidelines and procedures', member_count: 4, members: ['Amit Sharma', 'Rahul Verma (Lead)', 'Vikram Singh', 'Kavita Joshi'] },
        { collection_id: 2, collection_name: 'Product Design Guidelines', description: 'Figma assets, UI/UX templates, and design guidelines', member_count: 2, members: ['Neha Reddy (Lead)', 'Rahul Verma'] },
        { collection_id: 3, collection_name: 'Security & Compliance Policies', description: 'System auditing protocols, HIPAA/SOC2 checkbooks', member_count: 2, members: ['Sneha Gupta (Lead)', 'Arjun Kumar'] },
        { collection_id: 4, collection_name: 'Q1 Financial Audits', description: 'Quarterly financial analysis and review files', member_count: 3, members: ['Priya Patel (Lead)', 'Neha Reddy', 'Kavita Joshi'] },
        { collection_id: 5, collection_name: 'Devops Deployment Playbooks', description: 'Playbooks and guides for setting up environments on AWS', member_count: 4, members: ['Arjun Kumar (Lead)', 'Amit Sharma', 'Sneha Gupta', 'Vikram Singh'] }
    ];

    const mockDocuments = [
        { document_id: 1, title: 'Q1 Cloud Migration Roadmap', uploaded_by: 'Amit Sharma', collection_name: 'Standard Operating Procedures', file_name: 'q1-cloud-migration.pdf', file_size_bytes: 204800, status: 'pending', created_at: '2026-05-20T12:00:00.000Z', processed_at: null },
        { document_id: 2, title: 'Sales Data Model Audit', uploaded_by: 'Priya Patel', collection_name: 'Q1 Financial Audits', file_name: 'sales-analytics-audit.pdf', file_size_bytes: 153600, status: 'pending', created_at: '2026-05-19T14:30:00.000Z', processed_at: null },
        { document_id: 3, title: 'Core System Security Checklist', uploaded_by: 'Sneha Gupta', collection_name: 'Security & Compliance Policies', file_name: 'system-security-check.pdf', file_size_bytes: 307200, status: 'processed', created_at: '2026-05-18T09:15:00.000Z', processed_at: '2026-05-18T10:15:00.000Z', word_count: 51200, page_count: 204 },
        { document_id: 4, title: 'AWS Multi-Region Pipeline Guide', uploaded_by: 'Arjun Kumar', collection_name: 'Devops Deployment Playbooks', file_name: 'multiregion-pipeline-guide.pdf', file_size_bytes: 102400, status: 'pending', created_at: '2026-05-17T11:00:00.000Z', processed_at: null },
        { document_id: 5, title: 'Mobile App Dark Theme Guidelines', uploaded_by: 'Neha Reddy', collection_name: 'Product Design Guidelines', file_name: 'mobile-dark-theme-guidelines.pdf', file_size_bytes: 256000, status: 'pending', created_at: '2026-05-16T16:45:00.000Z', processed_at: null }
    ];

    async function fetchUsers() {
        const tableBody = document.querySelector('#usersTable tbody');
        try {
            const res = await fetch(`${API_BASE}/users`);
            const json = await res.json();
            if (json.success) {
                renderUsers(json.data, tableBody);
            } else {
                throw new Error(json.error);
            }
        } catch (err) {
            console.log('Using mock users data.');
            renderUsers(mockUsers, tableBody);
        }
    }

    function renderUsers(users, container) {
        if (!container) return;
        container.innerHTML = users.map(u => {
            const collBadges = u.collections && u.collections.length > 0
                ? u.collections.map(c => `<span class="team-badge">${c.collection_name}</span>`).join('')
                : '<span class="text-muted">—</span>';
            return `
                <tr>
                    <td>${u.user_id}</td>
                    <td class="font-semibold">${u.first_name} ${u.last_name}</td>
                    <td>${u.email}</td>
                    <td>${u.role_title || 'Contributor'}</td>
                    <td><span class="dept-badge">${u.department || 'General'}</span></td>
                    <td><div class="badges-container">${collBadges}</div></td>
                </tr>
            `;
        }).join('');
    }

    async function fetchCollections() {
        const grid = document.getElementById('collectionsGrid');
        try {
            const res = await fetch(`${API_BASE}/collections`);
            const json = await res.json();
            if (json.success) {
                // Fetch members for each collection
                const colls = json.data;
                for (let c of colls) {
                    const mRes = await fetch(`${API_BASE}/collections/${c.collection_id}/members`);
                    const mJson = await mRes.json();
                    c.members = mJson.success ? mJson.data.map(m => `${m.first_name} ${m.last_name}${m.permission_level === 'Admin' ? ' (Admin)' : ''}`) : [];
                }
                renderCollections(colls, grid);
            } else {
                throw new Error(json.error);
            }
        } catch (err) {
            console.log('Using mock collections data.');
            renderCollections(mockCollections, grid);
        }
    }

    function renderCollections(colls, container) {
        if (!container) return;
        container.innerHTML = colls.map(c => {
            const memberChips = c.members && c.members.length > 0
                ? c.members.map(m => `<span class="member-chip ${m.includes('(Admin)') || m.includes('Lead') ? 'member-chip--lead' : ''}">${m}</span>`).join('')
                : '<span class="text-muted" style="font-size: 0.85rem; padding-left: 0.5rem;">No active collaborators</span>';
            return `
                <div class="team-card">
                    <div class="team-card-header">
                        <h3>${c.collection_name}</h3>
                        <span class="member-count">${c.member_count || 0} collaborators</span>
                    </div>
                    <p class="team-desc">${c.description || 'No description provided.'}</p>
                    <div class="team-members">
                        ${memberChips}
                    </div>
                </div>
            `;
        }).join('');
    }

    async function fetchDocuments() {
        const tableBody = document.querySelector('#allDocumentsTable tbody');
        try {
            const res = await fetch(`${API_BASE}/documents`);
            const json = await res.json();
            if (json.success) {
                renderDocuments(json.data, tableBody, true);
            } else {
                throw new Error(json.error);
            }
        } catch (err) {
            console.log('Using mock documents data.');
            renderDocuments(mockDocuments, tableBody, false);
        }
    }

    function renderDocuments(docs, container, showActions = false) {
        if (!container) return;
        container.innerHTML = docs.map(d => {
            const formattedDate = new Date(d.created_at).toLocaleDateString();
            const auditDate = d.processed_at ? new Date(d.processed_at).toLocaleDateString() : '—';
            const size = formatFileSize(d.file_size_bytes);
            
            let downloadLink = `<span class="file-name">${d.file_name}</span>`;
            if (showActions) {
                downloadLink = `<a href="#" class="file-download-btn" data-id="${d.document_id}">${d.file_name}</a>`;
            }

            return `
                <tr>
                    <td>#${d.document_id}</td>
                    <td class="font-semibold">${d.title}</td>
                    <td>${d.uploaded_by}</td>
                    <td><span class="team-badge">${d.collection_name}</span></td>
                    <td>${downloadLink}</td>
                    <td>${size}</td>
                    <td><span class="status-badge status--${d.status}">${d.status}</span></td>
                    <td>${formattedDate}</td>
                    <td>${auditDate}</td>
                </tr>
            `;
        }).join('');

        // Bind download actions if API-connected
        if (showActions) {
            container.querySelectorAll('.file-download-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.preventDefault();
                    const docId = btn.dataset.id;
                    try {
                        const res = await fetch(`${API_BASE}/documents/${docId}/download`);
                        const json = await res.json();
                        if (json.success && json.data.download_url) {
                            window.open(json.data.download_url, '_blank');
                        } else {
                            showToast('Failed to acquire secure download ticket', 'error');
                        }
                    } catch (err) {
                        showToast('Error requesting download ticket', 'error');
                    }
                });
            });
        }
    }

    async function fetchDashboardStats() {
        try {
            const res = await fetch(`${API_BASE}/dashboard/stats`);
            const json = await res.json();
            if (json.success) {
                document.getElementById('statUsers').textContent = json.data.total_users;
                document.getElementById('statCollections').textContent = json.data.total_collections;
                document.getElementById('statDocuments').textContent = json.data.total_documents;
                document.getElementById('statPending').textContent = json.data.pending_documents;

                const recentTableBody = document.querySelector('#recentDocumentsTable tbody');
                if (recentTableBody && json.data.recent_documents) {
                    recentTableBody.innerHTML = json.data.recent_documents.map(d => `
                        <tr>
                            <td>#${d.document_id}</td>
                            <td class="font-semibold">${d.title}</td>
                            <td>${d.uploaded_by}</td>
                            <td><span class="team-badge">${d.collection_name}</span></td>
                            <td><span class="status-badge status--${d.status}">${d.status}</span></td>
                            <td>${new Date(d.created_at).toLocaleDateString()}</td>
                        </tr>
                    `).join('');
                }
            } else {
                throw new Error(json.error);
            }
        } catch (err) {
            console.log('Failed to fetch API stats. Rendering UI local values.');
        }
    }

    // ============================================================
    // ADD USER MODAL
    // ============================================================
    const btnAddUser = document.getElementById('btnAddUser');
    if (btnAddUser) {
        btnAddUser.addEventListener('click', () => {
            openModal('Add New User Account', `
                <div class="form-group">
                    <label for="modalFirstName">First Name <span class="required">*</span></label>
                    <input type="text" id="modalFirstName" placeholder="e.g., Amit">
                </div>
                <div class="form-group">
                    <label for="modalLastName">Last Name <span class="required">*</span></label>
                    <input type="text" id="modalLastName" placeholder="e.g., Sharma">
                </div>
                <div class="form-group">
                    <label for="modalEmail">Corporate Email Address <span class="required">*</span></label>
                    <input type="email" id="modalEmail" placeholder="e.g., amit@company.com">
                </div>
                <div class="form-group">
                    <label for="modalRoleTitle">Job / Role Title</label>
                    <input type="text" id="modalRoleTitle" placeholder="e.g., Software Architect">
                </div>
                <div class="form-group">
                    <label for="modalDepartment">Department</label>
                    <input type="text" id="modalDepartment" placeholder="e.g., Engineering">
                </div>
                <button class="btn btn--primary" id="modalSubmitUser">Register User</button>
            `);

            // Handle submit
            document.getElementById('modalSubmitUser').addEventListener('click', async () => {
                const firstName = document.getElementById('modalFirstName').value.trim();
                const lastName  = document.getElementById('modalLastName').value.trim();
                const email     = document.getElementById('modalEmail').value.trim();
                const roleTitle = document.getElementById('modalRoleTitle').value.trim();
                const department = document.getElementById('modalDepartment').value.trim();

                if (!firstName || !lastName || !email) {
                    showToast('Please fill in all required fields', 'error');
                    return;
                }

                try {
                    const response = await fetch(`${API_BASE}/users`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ first_name: firstName, last_name: lastName, email, role_title: roleTitle, department })
                    });

                    const data = await response.json();

                    if (data.success) {
                        showToast(`User "${firstName} ${lastName}" registered successfully!`);
                        closeModal();
                        fetchUsers();
                    } else {
                        showToast(data.error || 'Failed to register user', 'error');
                    }
                } catch (err) {
                    showToast('User added in demo mode (API offline)', 'success');
                    closeModal();
                }
            });
        });
    }

    // ============================================================
    // ADD COLLECTION MODAL
    // ============================================================
    const btnAddCollection = document.getElementById('btnAddCollection');
    if (btnAddCollection) {
        btnAddCollection.addEventListener('click', () => {
            openModal('Create New Workspace Collection', `
                <div class="form-group">
                    <label for="modalCollectionName">Collection Name <span class="required">*</span></label>
                    <input type="text" id="modalCollectionName" placeholder="e.g., Machine Learning Assets">
                </div>
                <div class="form-group">
                    <label for="modalCollectionDesc">Description / Context</label>
                    <input type="text" id="modalCollectionDesc" placeholder="e.g., Contains ML models and design briefs">
                </div>
                <button class="btn btn--primary" id="modalSubmitCollection">Create Collection</button>
            `);

            document.getElementById('modalSubmitCollection').addEventListener('click', async () => {
                const collectionName = document.getElementById('modalCollectionName').value.trim();
                const description    = document.getElementById('modalCollectionDesc').value.trim();

                if (!collectionName) {
                    showToast('Collection name is required', 'error');
                    return;
                }

                try {
                    const response = await fetch(`${API_BASE}/collections`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ collection_name: collectionName, description })
                    });

                    const data = await response.json();

                    if (data.success) {
                        showToast(`Collection "${collectionName}" created successfully!`);
                        closeModal();
                        fetchCollections();
                    } else {
                        showToast(data.error || 'Failed to create collection', 'error');
                    }
                } catch (err) {
                    showToast('Collection added in demo mode (API offline)', 'success');
                    closeModal();
                }
            });
        });
    }

    // ============================================================
    // FILE UPLOAD — Drag & Drop
    // ============================================================
    const fileDropZone = document.getElementById('fileDropZone');
    const fileInput    = document.getElementById('documentFile');
    const filePreview  = document.getElementById('filePreview');
    const fileNameEl   = document.getElementById('fileName');
    const fileSizeEl   = document.getElementById('fileSize');
    const removeFileBtn = document.getElementById('removeFile');

    let selectedFile = null;

    if (fileDropZone) {
        // Click to browse
        fileDropZone.addEventListener('click', (e) => {
            if (e.target !== removeFileBtn && !removeFileBtn.contains(e.target)) {
                fileInput.click();
            }
        });

        // Drag events
        fileDropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileDropZone.classList.add('dragover');
        });

        fileDropZone.addEventListener('dragleave', () => {
            fileDropZone.classList.remove('dragover');
        });

        fileDropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            fileDropZone.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                handleFileSelect(files[0]);
            }
        });

        // File input change
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                handleFileSelect(fileInput.files[0]);
            }
        });

        // Remove file
        removeFileBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            selectedFile = null;
            fileInput.value = '';
            filePreview.style.display = 'none';
        });
    }

    function handleFileSelect(file) {
        const maxSize = 10 * 1024 * 1024; // 10 MB
        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain'
        ];

        if (!allowedTypes.includes(file.type)) {
            showToast('Only PDF, DOC, DOCX, and TXT files are allowed', 'error');
            return;
        }

        if (file.size > maxSize) {
            showToast('File size exceeds 10MB limit', 'error');
            return;
        }

        selectedFile = file;
        fileNameEl.textContent = file.name;
        fileSizeEl.textContent = formatFileSize(file.size);
        filePreview.style.display = 'flex';
    }

    function formatFileSize(bytes) {
        if (!bytes) return '0 B';
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    // ============================================================
    // UPLOAD FORM SUBMIT
    // ============================================================
    const uploadForm = document.getElementById('uploadForm');
    if (uploadForm) {
        uploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const title         = document.getElementById('documentTitle').value.trim();
            const collection_id = document.getElementById('documentCollection').value;
            const user_id       = document.getElementById('documentUser').value;
            const description   = document.getElementById('documentDescription').value.trim();

            if (!title || !collection_id || !user_id) {
                showToast('Please fill in all required fields', 'error');
                return;
            }

            if (!selectedFile) {
                showToast('Please select a file to upload', 'error');
                return;
            }

            const formData = new FormData();
            formData.append('title', title);
            formData.append('collection_id', collection_id);
            formData.append('user_id', user_id);
            formData.append('description', description);
            formData.append('document_file', selectedFile);

            const submitBtn = document.getElementById('submitDocument');
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" stroke-dasharray="60" stroke-dashoffset="20"/>
                </svg>
                Uploading to S3...
            `;

            try {
                const response = await fetch(`${API_BASE}/documents/upload`, {
                    method: 'POST',
                    body: formData
                });

                const data = await response.json();

                if (data.success) {
                    showToast(`Document "${title}" uploaded successfully!`);
                    uploadForm.reset();
                    selectedFile = null;
                    filePreview.style.display = 'none';
                } else {
                    showToast(data.error || 'Upload failed', 'error');
                }
            } catch (err) {
                showToast('Document uploaded in demo mode (API offline)', 'success');
                uploadForm.reset();
                selectedFile = null;
                filePreview.style.display = 'none';
            }

            submitBtn.disabled = false;
            submitBtn.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="17 8 12 3 7 8"/>
                    <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                Upload to S3 & Index
            `;
        });
    }

    // ============================================================
    // REPORT STATUS FILTER
    // ============================================================
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter) {
        statusFilter.addEventListener('change', () => {
            const filter = statusFilter.value;
            const rows = document.querySelectorAll('#allDocumentsTable tbody tr');

            rows.forEach(row => {
                const statusBadge = row.querySelector('.status-badge');
                if (!statusBadge) return;

                const status = statusBadge.textContent.trim().toLowerCase();

                if (filter === 'all' || status === filter) {
                    row.style.display = '';
                } else {
                    row.style.display = 'none';
                }
            });
        });
    }

    // ============================================================
    // ANIMATE STATS ON LOAD
    // ============================================================
    function animateStats() {
        const statValues = document.querySelectorAll('.stat-value');
        statValues.forEach(el => {
            const target = parseInt(el.textContent);
            if (isNaN(target)) return;
            let current = 0;
            const increment = Math.ceil(target / 30);
            const timer = setInterval(() => {
                current += increment;
                if (current >= target) {
                    current = target;
                    clearInterval(timer);
                }
                el.textContent = current;
            }, 40);
        });
    }

    // Trigger animation
    animateStats();

    // ============================================================
    // GLOBAL SEARCH
    // ============================================================
    const globalSearch = document.getElementById('globalSearch');
    if (globalSearch) {
        globalSearch.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            const activeSection = document.querySelector('.content-section.active');
            if (!activeSection) return;

            const rows = activeSection.querySelectorAll('table tbody tr');
            rows.forEach(row => {
                const text = row.textContent.toLowerCase();
                row.style.display = text.includes(query) ? '' : 'none';
            });
        });
    }

    // ============================================================
    // KEYBOARD SHORTCUT — Escape to close modal
    // ============================================================
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal();
        }
    });

    // Run initial dashboard call
    fetchDashboardStats();

    console.log('%c🚀 DocuVault — Load Success', 'color: #8b5cf6; font-weight: bold; font-size: 14px;');
});
