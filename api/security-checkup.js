
module.exports = async (req, res) => {
  // Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed. Please use POST."
    });
  }

  try {
    const body = req.body || {};

    // The frontend sends six checkbox answers
    const answers = body.answers;

    if (!Array.isArray(answers) || answers.length !== 6) {
      return res.status(400).json({
        success: false,
        message: "Please provide all six security checkup answers."
      });
    }

    // Make sure every answer is true or false
    if (!answers.every(answer => typeof answer === "boolean")) {
      return res.status(400).json({
        success: false,
        message: "Each answer must be true or false."
      });
    }

    // Calculate the security score
    const checkedCount = answers.filter(Boolean).length;
    const score = Math.round((checkedCount / 6) * 100);

    // Determine the security status
    let status;

    if (score >= 80) {
      status = "Good";
    } else if (score >= 50) {
      status = "Moderate";
    } else {
      status = "At Risk";
    }

    // Recommend improvements for unchecked answers
    const recommendations = [
      "Use strong, unique passwords for business accounts.",
      "Enable two-factor authentication wherever possible.",
      "Regularly back up important business data.",
      "Keep software and devices up to date.",
      "Train employees to recognise phishing attempts.",
      "Restrict access to sensitive business information."
    ];

    const actions = recommendations.filter(
      (recommendation, index) => !answers[index]
    );

    // Return the assessment result
    return res.status(200).json({
      success: true,
      assessment: {
        score,
        status,
        recommendations: actions,
        completedAt: new Date().toISOString(),
        answers
      }
    });

  } catch (error) {
    console.error("Security checkup error:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while calculating your security score."
    });
  }
};
