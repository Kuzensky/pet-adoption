for (let attempt = 0; attempt < 60; attempt++) {
  try {
    const response = await fetch('http://localhost:8082');
    if (response.ok) process.exit(0);
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
throw new Error('Expo preview did not become ready.');
