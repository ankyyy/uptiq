import type { Request, Response } from 'express';
import { HttpError } from '../utils/http-error';
import { fathomService } from '../services/fathom.service';

const getAuthContext = (req: Request) => {
  if (!req.authContext) {
    throw new HttpError(401, 'Authentication context missing');
  }
  return req.authContext;
};

export const listMeetings = async (req: Request, res: Response) => {
  const context = getAuthContext(req);
  const { cursor } = req.query;
  
  // Note: Fathom API uses cursor-based pagination only, limit parameter is not supported
  // We accept it in the query for API consistency but it's not sent to Fathom
  const response = await fathomService.listMeetings(context, {
    cursor: cursor?.toString()
  });
  res.json(response);
};

export const getMeetingSummary = async (req: Request, res: Response) => {
  const context = getAuthContext(req);
  const { id } = req.params;
  
  if (!id || id.trim() === '') {
    return res.status(400).json({ message: 'Meeting ID is required' });
  }
  
  const response = await fathomService.getMeetingSummary(context, id);
  res.json(response);
};

export const getMeetingTranscript = async (req: Request, res: Response) => {
  const context = getAuthContext(req);
  const { id } = req.params;
  const { cursor } = req.query;
  
  if (!id || id.trim() === '') {
    return res.status(400).json({ message: 'Meeting ID is required' });
  }
  
  // Note: Fathom API uses cursor-based pagination only, limit parameter is not supported
  // We accept it in the query for API consistency but it's not sent to Fathom
  const response = await fathomService.getMeetingTranscript(context, id, {
    cursor: cursor?.toString()
  });
  res.json(response);
};
