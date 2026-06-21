/**
 * Helper to fetch YouTube Data and Analytics.
 */

export async function fetchChannelAnalytics(accessToken: string) {
  const headers = { Authorization: `Bearer ${accessToken}` };

  // 1. Get Channel ID, Title, Description, Thumbnail, Stats, Topics, Keywords, and Uploads Playlist
  const channelResp = await fetch(
    "https://youtube.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics,topicDetails,brandingSettings&mine=true",
    { headers }
  );
  if (!channelResp.ok) {
    throw new Error(`Failed to fetch channel data: ${await channelResp.text()}`);
  }
  const channelData = await channelResp.json();
  if (!channelData.items || channelData.items.length === 0) {
    throw new Error("No YouTube channel found for this user.");
  }

  const channel = channelData.items[0];
  const channelId = channel.id;
  const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;

  const keywordsStr = channel.brandingSettings?.channel?.keywords || "";
  const topics = (channel.topicDetails?.topicCategories || []).map((t: string) => t.split('/').pop()).join(', ');

  const profile = {
    title: channel.snippet?.title || "Unknown Channel",
    description: channel.snippet?.description || "",
    keywords: keywordsStr,
    topics: topics,
    thumbnail: channel.snippet?.thumbnails?.high?.url || channel.snippet?.thumbnails?.default?.url || "",
    subscriber_count: parseInt(channel.statistics?.subscriberCount || "0", 10),
    view_count: parseInt(channel.statistics?.viewCount || "0", 10),
    video_count: parseInt(channel.statistics?.videoCount || "0", 10),
    has_real_analytics: true,
    demographics: {} as any,
    analytics: {} as any,
  };

  let videos: any[] = [];

  // 2. Fetch recent videos from Uploads playlist
  if (uploadsPlaylistId) {
    const playlistResp = await fetch(
      `https://youtube.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${uploadsPlaylistId}`,
      { headers }
    );
    if (playlistResp.ok) {
      const playlistData = await playlistResp.json();
      const videoIds = (playlistData.items || []).map((item: any) => item.contentDetails?.videoId).filter(Boolean);

      if (videoIds.length > 0) {
        // 3. Get Video Statistics
        const videosResp = await fetch(
          `https://youtube.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${videoIds.join(",")}`,
          { headers }
        );
        if (videosResp.ok) {
          const videosData = await videosResp.json();
          videos = (videosData.items || []).map((v: any) => ({
            id: v.id,
            title: v.snippet?.title,
            description: v.snippet?.description,
            published_at: v.snippet?.publishedAt,
            thumbnail: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.default?.url || "",
            views: parseInt(v.statistics?.viewCount || "0", 10),
            likes: parseInt(v.statistics?.likeCount || "0", 10),
            duration: v.contentDetails?.duration,
            analytics: {
              views_graph: [],
              retention_graph: [],
            }
          }));
        }
      }
    }
  }

  // 4. Fetch Per-Video Graphs for the 10 most recent videos
  try {
    const top10Vids = videos.slice(0, 10);
    const endDate = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const startDateObj = new Date();
    startDateObj.setDate(startDateObj.getDate() - 28);
    const startDate = startDateObj.toISOString().split("T")[0];

    // Note: We loop them sequentially or Promise.all to avoid hitting limits too hard.
    await Promise.all(top10Vids.map(async (v) => {
      // Fetch Views Graph
      try {
        const viewsResp = await fetch(
          `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views&dimensions=day&filters=video==${v.id}&sort=day`,
          { headers }
        );
        if (viewsResp.ok) {
          const viewsData = await viewsResp.json();
          v.analytics.views_graph = (viewsData.rows || []).map((row: any[]) => ({ day: row[0], views: row[1] }));
        }
      } catch (e) {
        // Skip silently if permission or data is not available
      }

      // Fetch Retention Graph
      try {
        const retentionResp = await fetch(
          `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=audienceWatchRatio,relativeRetentionPerformance&dimensions=elapsedVideoTimeRatio&filters=video==${v.id}&sort=elapsedVideoTimeRatio`,
          { headers }
        );
        if (retentionResp.ok) {
          const retData = await retentionResp.json();
          v.analytics.retention_graph = (retData.rows || []).map((row: any[]) => ({
            time_ratio: row[0],
            watch_ratio: row[1],
            relative_performance: row[2]
          }));
        }
      } catch (e) {
        // Skip silently if retention graph is not available
      }
    }));
  } catch (e) {
    console.error("Failed to fetch per-video analytics", e);
  }

  // 5. Fetch Analytics (Demographics) for last 28 days
  try {
    const endDate = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const startDateObj = new Date();
    startDateObj.setDate(startDateObj.getDate() - 28);
    const startDate = startDateObj.toISOString().split("T")[0];

    // Country demographics
    const countryResp = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views&dimensions=country&sort=-views&maxResults=10`,
      { headers }
    );
    if (countryResp.ok) {
      const countryData = await countryResp.json();
      const countries: Record<string, number> = {};
      (countryData.rows || []).forEach((row: any[]) => {
        countries[row[0]] = row[1];
      });
      profile.demographics.country = countries;
    }

    // Age group demographics
    const ageResp = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views&dimensions=ageGroup&sort=ageGroup`,
      { headers }
    );
    if (ageResp.ok) {
      const ageData = await ageResp.json();
      const ageGroups: Record<string, number> = {};
      (ageData.rows || []).forEach((row: any[]) => {
        ageGroups[row[0]] = row[1];
      });
      profile.demographics.ageGroup = ageGroups;
    }

    // Gender demographics
    const genderResp = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views&dimensions=gender&sort=-views`,
      { headers }
    );
    if (genderResp.ok) {
      const genderData = await genderResp.json();
      const genders: Record<string, number> = {};
      (genderData.rows || []).forEach((row: any[]) => {
        genders[row[0]] = row[1];
      });
      profile.demographics.gender = genders;
    }

    // Traffic Sources
    const trafficResp = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views&dimensions=insightTrafficSourceType&sort=-views&maxResults=5`,
      { headers }
    );
    if (trafficResp.ok) {
      const trafficData = await trafficResp.json();
      const traffic: Record<string, number> = {};
      (trafficData.rows || []).forEach((row: any[]) => {
        traffic[row[0]] = row[1];
      });
      profile.analytics.trafficSource = traffic;
    }

    // Device Types
    const deviceResp = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=views&dimensions=deviceType&sort=-views`,
      { headers }
    );
    if (deviceResp.ok) {
      const deviceData = await deviceResp.json();
      const devices: Record<string, number> = {};
      (deviceData.rows || []).forEach((row: any[]) => {
        devices[row[0]] = row[1];
      });
      profile.analytics.deviceType = devices;
    }
  } catch (e) {
    console.error("Failed to fetch analytics (maybe missing scope or channel is empty)", e);
    profile.has_real_analytics = false;
  }

  return { profile, videos };
}
