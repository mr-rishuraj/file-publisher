function Section({ title, children }) {
  return (
    <section className="mt-6 border-t pt-4">
      <h4 className="mb-2 font-semibold">{title}</h4>
      {children}
    </section>
  )
}

function Empty() {
  return <p className="text-sm text-gray-400">Nothing added yet.</p>
}

export default function FormOutput({ resume }) {
  // Guard every field: data saved by an older version may be missing keys.
  const skills = (resume.skills ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  const education = Array.isArray(resume.education) ? resume.education : []
  const experience = Array.isArray(resume.experience) ? resume.experience : []
  const projects = Array.isArray(resume.projects) ? resume.projects : []
  const links = resume.links ?? {}

  const linkEntries = [
    ['GitHub', links.github],
    ['LinkedIn', links.linkedin],
    ['Portfolio', links.portfolio],
  ].filter(([, url]) => url)

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-4 text-xl font-bold">Output</h2>

      <h3 className="text-2xl font-semibold">{resume.name || 'No name'}</h3>
      <p className="text-gray-600">
        {[resume.email, resume.phone].filter(Boolean).join(' · ') || 'No contact details'}
      </p>

      <Section title="Skills">
        {skills.length === 0 ? (
          <Empty />
        ) : (
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <span key={skill} className="rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800">
                {skill}
              </span>
            ))}
          </div>
        )}
      </Section>

      <Section title="Education">
        {education.length === 0 ? (
          <Empty />
        ) : (
          education.map((item, i) => (
            <div key={i} className="mb-3">
              <p className="font-medium">{item.degree}</p>
              <p className="text-sm text-gray-600">
                {[item.institution, item.year].filter(Boolean).join(' · ')}
              </p>
            </div>
          ))
        )}
      </Section>

      <Section title="Experience">
        {experience.length === 0 ? (
          <Empty />
        ) : (
          experience.map((item, i) => (
            <div key={i} className="mb-3">
              <p className="font-medium">
                {item.role}
                {item.company && ` at ${item.company}`}
              </p>
              {(item.startDate || item.endDate) && (
                <p className="text-sm text-gray-600">
                  {item.startDate} – {item.endDate || 'Present'}
                </p>
              )}
              {item.description && <p className="mt-1 text-sm text-gray-700">{item.description}</p>}
            </div>
          ))
        )}
      </Section>

      <Section title="Projects">
        {projects.length === 0 ? (
          <Empty />
        ) : (
          projects.map((item, i) => (
            <div key={i} className="mb-3">
              <p className="font-medium">{item.title}</p>
              {item.description && <p className="text-sm text-gray-700">{item.description}</p>}
              {Array.isArray(item.technologies) && item.technologies.length > 0 && (
                <p className="mt-1 text-sm text-gray-500">{item.technologies.join(', ')}</p>
              )}
            </div>
          ))
        )}
      </Section>

      <Section title="Links">
        {linkEntries.length === 0 ? (
          <Empty />
        ) : (
          <ul className="space-y-1 text-sm">
            {linkEntries.map(([label, url]) => (
              <li key={label}>
                <span className="font-medium">{label}:</span>{' '}
                <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                  {url}
                </a>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
